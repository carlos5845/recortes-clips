import random
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.collectors.manager import ChatIngestionManager, get_ingestion_manager
from app.core.db import get_db
from app.models.chat import ChatMessage
from app.models.twitch import Channel
from app.schemas.chat import (
    ChatMessageResponse,
    ChatStatusResponse,
    SimulateChatRequest,
)

router = APIRouter(prefix="/api/v1", tags=["chat"])

SAMPLE_CHATTERS = [
    ("alex_gamer", "AlexGamer", "#1E90FF"),
    ("mari_twitch", "MariTwitch", "#FF69B4"),
    ("carlos_pro", "CarlosPro", "#00FF7F"),
    ("val_clips", "ValClips", "#FFD700"),
    ("stream_fan_99", "StreamFan99", "#8A2BE2"),
    ("pixel_warrior", "PixelWarrior", "#FF4500"),
    ("luna_dark", "LunaDark", "#00CED1"),
    ("ghost_rider", "GhostRider", "#32CD32"),
]

SCENARIO_TEMPLATES = {
    "laugh": [
        "JAJAJAJAJAJAJAJA",
        "NO PUEDE SER JAJAJA 😂😂😂",
        "LMAOOOOOOOO",
        "KEKW KEKW KEKW",
        "me muero de risa jajajajaja",
        "OMEGALUL que acaba de pasar",
        "JAJAJAJAJA epic fail",
    ],
    "hype": [
        "VAMOOOOOOOOOOOOOS 🔥🔥🔥",
        "POGGERS POGGERS",
        "QUE JUGADAAAAAA",
        "LET'S GOOOOOOOOO",
        "VAYA CLUTCH DIOS MIO",
        "CLIP THAT RIGHT NOW",
        "W PLAY W PLAY 🏆🏆",
    ],
    "clip": [
        "!clip",
        "CLIP IT CLIP IT",
        "alguien clipee esto por favor!!",
        "clip de la semana asegurado",
        "clipenloooooo 🎬🎬",
        "directo a tiktok este momento",
    ],
    "random": [
        "hola chat!",
        "que juego tan bueno",
        "a que hora termina el stream?",
        "saludos desde España!",
        "gg wp",
        "buena partida",
    ],
}


@router.get("/chat/status", response_model=ChatStatusResponse)
async def get_chat_status(
    manager: Annotated[ChatIngestionManager, Depends(get_ingestion_manager)],
) -> ChatStatusResponse:
    """Get live chat ingestion metrics and connection status."""
    stats = manager.get_stats()
    return ChatStatusResponse(**stats)


@router.post("/chat/start", response_model=ChatStatusResponse)
async def start_chat_ingestion(
    manager: Annotated[ChatIngestionManager, Depends(get_ingestion_manager)],
) -> ChatStatusResponse:
    """Start the background Twitch EventSub chat collector."""
    await manager.start()
    return ChatStatusResponse(**manager.get_stats())


@router.post("/chat/stop", response_model=ChatStatusResponse)
async def stop_chat_ingestion(
    manager: Annotated[ChatIngestionManager, Depends(get_ingestion_manager)],
) -> ChatStatusResponse:
    """Stop the background Twitch EventSub chat collector."""
    await manager.stop()
    return ChatStatusResponse(**manager.get_stats())


@router.get("/channels/{channel_id}/messages", response_model=list[ChatMessageResponse])
async def list_channel_messages(
    channel_id: uuid.UUID,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    db: AsyncSession = Depends(get_db),
) -> list[ChatMessageResponse]:
    """Retrieve recent chat messages captured for a given channel."""
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.channel_id == channel_id)
        .order_by(ChatMessage.sent_at.desc())
        .limit(limit)
    )
    res = await db.execute(stmt)
    messages = res.scalars().all()
    return [ChatMessageResponse.model_validate(msg) for msg in messages]


@router.post(
    "/channels/{channel_id}/simulate",
    response_model=list[ChatMessageResponse],
    status_code=status.HTTP_201_CREATED,
)
async def simulate_channel_chat(
    channel_id: uuid.UUID,
    payload: SimulateChatRequest,
    db: AsyncSession = Depends(get_db),
    manager: ChatIngestionManager = Depends(get_ingestion_manager),
) -> list[ChatMessageResponse]:
    """Generate realistic test chat messages to verify detection algorithms."""
    chan_stmt = select(Channel).where(Channel.id == channel_id)
    chan_res = await db.execute(chan_stmt)
    channel = chan_res.scalar_one_or_none()
    if not channel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    templates = SCENARIO_TEMPLATES.get(payload.scenario, SCENARIO_TEMPLATES["random"])
    generated: list[ChatMessage] = []

    for _ in range(payload.count):
        login, name, color = random.choice(SAMPLE_CHATTERS)
        text = payload.custom_text or random.choice(templates)
        msg = await manager.simulate_message(
            broadcaster_user_id=channel.twitch_channel_id,
            chatter_login=login,
            chatter_name=name,
            text=text,
            db=db,
        )
        generated.append(msg)

    return [ChatMessageResponse.model_validate(m) for m in generated]
