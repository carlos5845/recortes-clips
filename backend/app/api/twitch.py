import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.db import get_db
from app.core.logging import get_logger
from app.core.security import decrypt_token, encrypt_token
from app.models.twitch import Channel, Stream, TwitchAccount
from app.models.user import User
from app.schemas.twitch import (
    AddChannelRequest,
    ChannelResponse,
    ChannelUpdateMonitor,
    StreamResponse,
    TwitchAccountResponse,
    TwitchAuthUrlResponse,
)
from app.services.twitch_service import TwitchAPIError, TwitchAuthError, TwitchService

logger = get_logger(__name__)

router = APIRouter(prefix="/api/v1", tags=["twitch"])


def get_twitch_service() -> TwitchService:
    return TwitchService()


@router.get("/auth/twitch/login", response_model=TwitchAuthUrlResponse)
async def twitch_login(
    redirect: bool = False,
    service: TwitchService = Depends(get_twitch_service),
) -> TwitchAuthUrlResponse | RedirectResponse:
    """Generate Twitch OAuth authorization URL. If redirect=true, directly redirects to Twitch."""
    auth_url, state = service.get_authorization_url()
    if redirect:
        return RedirectResponse(url=auth_url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)
    return TwitchAuthUrlResponse(auth_url=auth_url, state=state)


@router.get("/auth/twitch/callback")
async def twitch_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    error_description: str | None = None,
    db: AsyncSession = Depends(get_db),
    service: TwitchService = Depends(get_twitch_service),
) -> RedirectResponse:
    """OAuth callback endpoint: exchanges code for tokens, persists account and channel."""
    settings = get_settings()

    if error:
        logger.warning("twitch_oauth_denied", error=error, description=error_description)
        redirect_target = f"{settings.frontend_url}?error={error}"
        return RedirectResponse(url=redirect_target, status_code=status.HTTP_307_TEMPORARY_REDIRECT)

    if not code:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing OAuth code")

    try:
        tokens = await service.exchange_code(code)
    except TwitchAuthError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=f"Token exchange failed: {exc}"
        ) from exc

    access_token = tokens["access_token"]
    refresh_token = tokens.get("refresh_token", "")
    expires_in = tokens.get("expires_in", 3600)
    token_expires_at = datetime.now(UTC) + timedelta(seconds=expires_in)
    scopes = tokens.get("scope", [])

    try:
        user_data = await service.get_user_info(access_token)
    except TwitchAPIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Failed to fetch user info: {exc}"
        ) from exc

    twitch_user_id = user_data["id"]
    twitch_login_name = user_data["login"]
    display_name = user_data["display_name"]
    email = user_data.get("email")
    profile_image_url = user_data.get("profile_image_url")

    # Upsert platform User
    user_stmt = select(User).where(User.username == twitch_login_name)
    user_res = await db.execute(user_stmt)
    user = user_res.scalar_one_or_none()
    if not user:
        user = User(username=twitch_login_name, email=email)
        db.add(user)
        await db.flush()

    # Upsert TwitchAccount with encrypted tokens
    acc_stmt = select(TwitchAccount).where(TwitchAccount.twitch_user_id == twitch_user_id)
    acc_res = await db.execute(acc_stmt)
    account = acc_res.scalar_one_or_none()

    enc_access = encrypt_token(access_token)
    enc_refresh = encrypt_token(refresh_token)

    if account:
        account.access_token_enc = enc_access
        account.refresh_token_enc = enc_refresh
        account.token_expires_at = token_expires_at
        account.scopes = scopes
        account.display_name = display_name
        account.profile_image_url = profile_image_url
        account.user_id = user.id
    else:
        account = TwitchAccount(
            user_id=user.id,
            twitch_user_id=twitch_user_id,
            twitch_login=twitch_login_name,
            display_name=display_name,
            email=email,
            profile_image_url=profile_image_url,
            access_token_enc=enc_access,
            refresh_token_enc=enc_refresh,
            token_expires_at=token_expires_at,
            scopes=scopes,
        )
        db.add(account)
        await db.flush()

    # Query and Upsert Channel information
    channel_data = await service.get_channel_info(twitch_user_id, access_token)
    chan_stmt = select(Channel).where(Channel.twitch_channel_id == twitch_user_id)
    chan_res = await db.execute(chan_stmt)
    channel = chan_res.scalar_one_or_none()

    if channel:
        channel.twitch_account_id = account.id
        channel.broadcaster_login = twitch_login_name
        channel.broadcaster_name = display_name
        if channel_data:
            channel.title = channel_data.get("title")
            channel.game_id = channel_data.get("game_id")
            channel.game_name = channel_data.get("game_name")
            channel.broadcaster_language = channel_data.get("broadcaster_language")
    else:
        channel = Channel(
            twitch_account_id=account.id,
            twitch_channel_id=twitch_user_id,
            broadcaster_login=twitch_login_name,
            broadcaster_name=display_name,
            broadcaster_language=channel_data.get("broadcaster_language") if channel_data else None,
            game_id=channel_data.get("game_id") if channel_data else None,
            game_name=channel_data.get("game_name") if channel_data else None,
            title=channel_data.get("title") if channel_data else None,
            is_monitored=True,
        )
        db.add(channel)

    await db.commit()
    logger.info("twitch_account_connected", user=twitch_login_name, id=twitch_user_id)

    target_url = f"{settings.frontend_url}?connected=true&channel={twitch_login_name}"
    return RedirectResponse(url=target_url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)


@router.get("/auth/twitch/accounts", response_model=list[TwitchAccountResponse])
async def list_twitch_accounts(
    db: AsyncSession = Depends(get_db),
) -> list[TwitchAccountResponse]:
    """List all connected Twitch accounts."""
    stmt = select(TwitchAccount).order_by(TwitchAccount.created_at.desc())
    res = await db.execute(stmt)
    accounts = res.scalars().all()
    return [TwitchAccountResponse.model_validate(acc) for acc in accounts]


@router.delete("/auth/twitch/accounts/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
async def disconnect_twitch_account(
    account_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    service: TwitchService = Depends(get_twitch_service),
) -> None:
    """Disconnect a Twitch account, revoke its access token, and delete it."""
    stmt = select(TwitchAccount).where(TwitchAccount.id == account_id)
    res = await db.execute(stmt)
    account = res.scalar_one_or_none()
    if not account:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Twitch account not found"
        )

    try:
        raw_token = decrypt_token(account.access_token_enc)
        await service.revoke_token(raw_token)
    except Exception as exc:
        logger.warning("token_revocation_error_ignored", error=str(exc))

    await db.delete(account)
    await db.commit()
    logger.info("twitch_account_disconnected", account_id=str(account_id))


@router.get("/channels", response_model=list[ChannelResponse])
async def list_channels(
    db: AsyncSession = Depends(get_db),
) -> list[ChannelResponse]:
    """List all registered channels."""
    stmt = select(Channel).order_by(Channel.broadcaster_name.asc())
    res = await db.execute(stmt)
    channels = res.scalars().all()
    return [ChannelResponse.model_validate(chan) for chan in channels]


@router.post("/channels", response_model=ChannelResponse, status_code=status.HTTP_201_CREATED)
async def add_channel(
    payload: AddChannelRequest,
    db: AsyncSession = Depends(get_db),
    service: TwitchService = Depends(get_twitch_service),
) -> ChannelResponse:
    """Add any public Twitch channel to monitor by username or URL."""
    clean_login = service.clean_channel_login(payload.broadcaster_login)
    if not clean_login:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nombre de usuario o URL de canal inválido",
        )

    # Get active connected account for tokens
    acc_stmt = select(TwitchAccount).order_by(TwitchAccount.created_at.desc()).limit(1)
    acc_res = await db.execute(acc_stmt)
    account = acc_res.scalar_one_or_none()
    if not account:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Se requiere cuenta conectada para consultar la API de Twitch",
        )

    access_token = await service.get_valid_token_for_account(account, db)

    try:
        user_data = await service.get_user_by_login(clean_login, access_token)
    except TwitchAPIError as exc:
        if exc.status_code == 401:
            try:
                access_token = await service.get_valid_token_for_account(account, db, force_refresh=True)
                user_data = await service.get_user_by_login(clean_login, access_token)
            except Exception as retry_exc:
                raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(retry_exc)) from retry_exc
        else:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    if not user_data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró el canal '{clean_login}' en Twitch",
        )

    twitch_user_id = user_data["id"]
    display_name = user_data["display_name"]
    broadcaster_login = user_data["login"]

    # Fetch channel metadata
    try:
        channel_data = await service.get_channel_info(twitch_user_id, access_token)
    except Exception:
        channel_data = None

    # Upsert Channel
    chan_stmt = select(Channel).where(Channel.twitch_channel_id == twitch_user_id)
    chan_res = await db.execute(chan_stmt)
    channel = chan_res.scalar_one_or_none()

    if channel:
        channel.twitch_account_id = account.id
        channel.broadcaster_login = broadcaster_login
        channel.broadcaster_name = display_name
        channel.is_monitored = True
        if channel_data:
            channel.title = channel_data.get("title")
            channel.game_id = channel_data.get("game_id")
            channel.game_name = channel_data.get("game_name")
            channel.broadcaster_language = channel_data.get("broadcaster_language")
    else:
        channel = Channel(
            twitch_account_id=account.id,
            twitch_channel_id=twitch_user_id,
            broadcaster_login=broadcaster_login,
            broadcaster_name=display_name,
            broadcaster_language=channel_data.get("broadcaster_language") if channel_data else None,
            game_id=channel_data.get("game_id") if channel_data else None,
            game_name=channel_data.get("game_name") if channel_data else None,
            title=channel_data.get("title") if channel_data else None,
            is_monitored=True,
        )
        db.add(channel)

    await db.flush()

    # Check if stream is live right now
    try:
        stream_data = await service.get_stream_info(twitch_user_id, access_token)
        if stream_data:
            twitch_stream_id = stream_data["id"]
            started_at = datetime.fromisoformat(stream_data["started_at"].replace("Z", "+00:00"))
            st_stmt = select(Stream).where(Stream.twitch_stream_id == twitch_stream_id)
            st_res = await db.execute(st_stmt)
            stream = st_res.scalar_one_or_none()
            if stream:
                stream.title = stream_data.get("title", stream.title)
                stream.viewer_count = stream_data.get("viewer_count", stream.viewer_count)
                stream.game_id = stream_data.get("game_id", stream.game_id)
                stream.game_name = stream_data.get("game_name", stream.game_name)
                stream.is_live = True
            else:
                stream = Stream(
                    channel_id=channel.id,
                    twitch_stream_id=twitch_stream_id,
                    title=stream_data.get("title", "Live Stream"),
                    game_id=stream_data.get("game_id"),
                    game_name=stream_data.get("game_name"),
                    type=stream_data.get("type", "live"),
                    viewer_count=stream_data.get("viewer_count", 0),
                    started_at=started_at,
                    is_live=True,
                )
                db.add(stream)
    except Exception as exc:
        logger.warning("stream_check_on_channel_add_failed", error=str(exc))

    await db.commit()
    await db.refresh(channel)

    from app.collectors.manager import get_ingestion_manager

    await get_ingestion_manager().refresh_channel_cache(db=db)
    logger.info("channel_added_for_monitoring", login=broadcaster_login, id=twitch_user_id)
    return ChannelResponse.model_validate(channel)


@router.delete("/channels/{channel_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_channel(
    channel_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a monitored channel."""
    stmt = select(Channel).where(Channel.id == channel_id)
    res = await db.execute(stmt)
    channel = res.scalar_one_or_none()
    if not channel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    await db.delete(channel)
    await db.commit()

    from app.collectors.manager import get_ingestion_manager

    await get_ingestion_manager().refresh_channel_cache(db=db)
    logger.info("channel_deleted", channel_id=str(channel_id))


@router.patch("/channels/{channel_id}/monitor", response_model=ChannelResponse)
async def toggle_channel_monitor(
    channel_id: uuid.UUID,
    payload: ChannelUpdateMonitor,
    db: AsyncSession = Depends(get_db),
) -> ChannelResponse:
    """Enable or disable chat capture / monitoring for a specific channel."""
    stmt = select(Channel).where(Channel.id == channel_id)
    res = await db.execute(stmt)
    channel = res.scalar_one_or_none()
    if not channel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    channel.is_monitored = payload.is_monitored
    await db.commit()
    await db.refresh(channel)
    logger.info(
        "channel_monitor_toggled",
        channel=channel.broadcaster_login,
        state=payload.is_monitored,
    )
    return ChannelResponse.model_validate(channel)


@router.get("/channels/{channel_id}/stream", response_model=StreamResponse | None)
async def get_channel_stream_status(
    channel_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    service: TwitchService = Depends(get_twitch_service),
) -> StreamResponse | None:
    """Check live stream status on Twitch for this channel and sync state."""
    stmt = select(Channel).where(Channel.id == channel_id)
    res = await db.execute(stmt)
    channel = res.scalar_one_or_none()
    if not channel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    # Get associated account token or fall back to any active connected account
    account = None
    if channel.twitch_account_id:
        acc_stmt = select(TwitchAccount).where(TwitchAccount.id == channel.twitch_account_id)
        acc_res = await db.execute(acc_stmt)
        account = acc_res.scalar_one_or_none()
    if not account:
        acc_stmt = select(TwitchAccount).order_by(TwitchAccount.created_at.desc()).limit(1)
        acc_res = await db.execute(acc_stmt)
        account = acc_res.scalar_one_or_none()

    if not account:
        # Fallback to current DB live stream status
        st_stmt = select(Stream).where(Stream.channel_id == channel.id, Stream.is_live.is_(True)).limit(1)
        st_res = await db.execute(st_stmt)
        stream = st_res.scalar_one_or_none()
        return StreamResponse.model_validate(stream) if stream else None

    access_token = await service.get_valid_token_for_account(account, db)

    try:
        stream_data = await service.get_stream_info(channel.twitch_channel_id, access_token)
    except TwitchAPIError as exc:
        if exc.status_code == 401:
            try:
                access_token = await service.get_valid_token_for_account(account, db, force_refresh=True)
                stream_data = await service.get_stream_info(channel.twitch_channel_id, access_token)
            except Exception as retry_exc:
                logger.warning("twitch_stream_status_retry_failed", channel=channel.broadcaster_login, error=str(retry_exc))
                st_stmt = select(Stream).where(Stream.channel_id == channel.id, Stream.is_live.is_(True)).limit(1)
                st_res = await db.execute(st_stmt)
                stream = st_res.scalar_one_or_none()
                return StreamResponse.model_validate(stream) if stream else None
        else:
            logger.warning("twitch_stream_status_api_failed", channel=channel.broadcaster_login, error=str(exc))
            st_stmt = select(Stream).where(Stream.channel_id == channel.id, Stream.is_live.is_(True)).limit(1)
            st_res = await db.execute(st_stmt)
            stream = st_res.scalar_one_or_none()
            return StreamResponse.model_validate(stream) if stream else None

    if not stream_data:
        # Mark active streams as ended
        ended_stmt = select(Stream).where(Stream.channel_id == channel.id, Stream.is_live.is_(True))
        ended_res = await db.execute(ended_stmt)
        live_streams = ended_res.scalars().all()
        now = datetime.now(UTC)
        for st in live_streams:
            st.is_live = False
            st.ended_at = now
        if live_streams:
            await db.commit()
        return None

    twitch_stream_id = stream_data["id"]
    started_at = datetime.fromisoformat(stream_data["started_at"].replace("Z", "+00:00"))

    # Update channel's title and category with latest live info
    if stream_data.get("title"):
        channel.title = stream_data["title"]
    if stream_data.get("game_name"):
        channel.game_name = stream_data["game_name"]
    if stream_data.get("game_id"):
        channel.game_id = stream_data["game_id"]

    # Upsert stream
    st_stmt = select(Stream).where(Stream.twitch_stream_id == twitch_stream_id)
    st_res = await db.execute(st_stmt)
    stream = st_res.scalar_one_or_none()

    if stream:
        stream.title = stream_data.get("title", stream.title)
        stream.viewer_count = stream_data.get("viewer_count", stream.viewer_count)
        stream.game_id = stream_data.get("game_id", stream.game_id)
        stream.game_name = stream_data.get("game_name", stream.game_name)
        stream.is_live = True
    else:
        stream = Stream(
            channel_id=channel.id,
            twitch_stream_id=twitch_stream_id,
            title=stream_data.get("title", "Live Stream"),
            game_id=stream_data.get("game_id"),
            game_name=stream_data.get("game_name"),
            type=stream_data.get("type", "live"),
            viewer_count=stream_data.get("viewer_count", 0),
            started_at=started_at,
            is_live=True,
        )
        db.add(stream)

    await db.commit()
    await db.refresh(stream)
    return StreamResponse.model_validate(stream)
