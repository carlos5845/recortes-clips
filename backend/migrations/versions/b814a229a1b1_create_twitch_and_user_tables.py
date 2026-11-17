"""create twitch and user tables

Revision ID: b814a229a1b1
Revises: 5a76526320fe
Create Date: 2026-11-17 09:10:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b814a229a1b1"
down_revision: str | Sequence[str] | None = "5a76526320fe"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # 1. users
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
    op.create_index(op.f("ix_users_username"), "users", ["username"], unique=True)

    # 2. twitch_accounts
    op.create_table(
        "twitch_accounts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("twitch_user_id", sa.String(length=50), nullable=False),
        sa.Column("twitch_login", sa.String(length=100), nullable=False),
        sa.Column("display_name", sa.String(length=100), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("profile_image_url", sa.String(length=500), nullable=True),
        sa.Column("access_token_enc", sa.String(length=1000), nullable=False),
        sa.Column("refresh_token_enc", sa.String(length=1000), nullable=False),
        sa.Column("token_expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("scopes", sa.JSON(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_twitch_accounts_user_id_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_twitch_accounts")),
    )
    op.create_index(
        op.f("ix_twitch_accounts_twitch_login"), "twitch_accounts", ["twitch_login"], unique=False
    )
    op.create_index(
        op.f("ix_twitch_accounts_twitch_user_id"),
        "twitch_accounts",
        ["twitch_user_id"],
        unique=True,
    )

    # 3. channels
    op.create_table(
        "channels",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("twitch_account_id", sa.Uuid(), nullable=False),
        sa.Column("twitch_channel_id", sa.String(length=50), nullable=False),
        sa.Column("broadcaster_login", sa.String(length=100), nullable=False),
        sa.Column("broadcaster_name", sa.String(length=100), nullable=False),
        sa.Column("broadcaster_language", sa.String(length=10), nullable=True),
        sa.Column("game_id", sa.String(length=50), nullable=True),
        sa.Column("game_name", sa.String(length=100), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=True),
        sa.Column("is_monitored", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["twitch_account_id"],
            ["twitch_accounts.id"],
            name=op.f("fk_channels_twitch_account_id_twitch_accounts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_channels")),
    )
    op.create_index(
        op.f("ix_channels_broadcaster_login"), "channels", ["broadcaster_login"], unique=False
    )
    op.create_index(
        op.f("ix_channels_twitch_channel_id"), "channels", ["twitch_channel_id"], unique=True
    )

    # 4. streams
    op.create_table(
        "streams",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("channel_id", sa.Uuid(), nullable=False),
        sa.Column("twitch_stream_id", sa.String(length=50), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("game_id", sa.String(length=50), nullable=True),
        sa.Column("game_name", sa.String(length=100), nullable=True),
        sa.Column("type", sa.String(length=50), server_default="live", nullable=False),
        sa.Column("viewer_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_live", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["channel_id"],
            ["channels.id"],
            name=op.f("fk_streams_channel_id_channels"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_streams")),
    )
    op.create_index(
        op.f("ix_streams_twitch_stream_id"), "streams", ["twitch_stream_id"], unique=True
    )


def downgrade() -> None:
    op.drop_table("streams")
    op.drop_table("channels")
    op.drop_table("twitch_accounts")
    op.drop_table("users")
