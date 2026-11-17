"""create chat messages and events tables

Revision ID: c925d338a2c2
Revises: b814a229a1b1
Create Date: 2026-11-17 09:55:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c925d338a2c2"
down_revision: str | Sequence[str] | None = "b814a229a1b1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # 1. chat_messages
    op.create_table(
        "chat_messages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("channel_id", sa.Uuid(), nullable=False),
        sa.Column("stream_id", sa.Uuid(), nullable=True),
        sa.Column("twitch_message_id", sa.String(length=100), nullable=False),
        sa.Column("chatter_user_id", sa.String(length=50), nullable=False),
        sa.Column("chatter_user_login", sa.String(length=100), nullable=False),
        sa.Column("chatter_user_name", sa.String(length=100), nullable=False),
        sa.Column("message_text", sa.String(length=1500), nullable=False),
        sa.Column("message_type", sa.String(length=50), server_default="text", nullable=False),
        sa.Column("emotes", sa.JSON(), nullable=False),
        sa.Column("badges", sa.JSON(), nullable=False),
        sa.Column("color", sa.String(length=20), nullable=True),
        sa.Column("is_cheer", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("bits", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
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
            name=op.f("fk_chat_messages_channel_id_channels"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["stream_id"],
            ["streams.id"],
            name=op.f("fk_chat_messages_stream_id_streams"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_chat_messages")),
    )
    op.create_index(
        op.f("ix_chat_messages_channel_id"), "chat_messages", ["channel_id"], unique=False
    )
    op.create_index(
        op.f("ix_chat_messages_stream_id"), "chat_messages", ["stream_id"], unique=False
    )
    op.create_index(
        op.f("ix_chat_messages_twitch_message_id"),
        "chat_messages",
        ["twitch_message_id"],
        unique=True,
    )
    op.create_index(
        op.f("ix_chat_messages_chatter_user_id"),
        "chat_messages",
        ["chatter_user_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_chat_messages_chatter_user_login"),
        "chat_messages",
        ["chatter_user_login"],
        unique=False,
    )
    op.create_index(
        op.f("ix_chat_messages_sent_at"), "chat_messages", ["sent_at"], unique=False
    )

    # 2. chat_events
    op.create_table(
        "chat_events",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("channel_id", sa.Uuid(), nullable=False),
        sa.Column("stream_id", sa.Uuid(), nullable=True),
        sa.Column("event_type", sa.String(length=50), nullable=False),
        sa.Column("event_data", sa.JSON(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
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
            name=op.f("fk_chat_events_channel_id_channels"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["stream_id"],
            ["streams.id"],
            name=op.f("fk_chat_events_stream_id_streams"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_chat_events")),
    )
    op.create_index(
        op.f("ix_chat_events_channel_id"), "chat_events", ["channel_id"], unique=False
    )
    op.create_index(
        op.f("ix_chat_events_stream_id"), "chat_events", ["stream_id"], unique=False
    )
    op.create_index(
        op.f("ix_chat_events_event_type"), "chat_events", ["event_type"], unique=False
    )
    op.create_index(
        op.f("ix_chat_events_occurred_at"), "chat_events", ["occurred_at"], unique=False
    )


def downgrade() -> None:
    op.drop_table("chat_events")
    op.drop_table("chat_messages")
