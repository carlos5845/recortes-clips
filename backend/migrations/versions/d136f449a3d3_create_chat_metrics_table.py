"""create chat metrics table

Revision ID: d136f449a3d3
Revises: c925d338a2c2
Create Date: 2026-11-17 10:07:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d136f449a3d3"
down_revision: str | Sequence[str] | None = "c925d338a2c2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "chat_metrics",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("channel_id", sa.Uuid(), nullable=False),
        sa.Column("stream_id", sa.Uuid(), nullable=True),
        sa.Column("window_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("window_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("window_size_seconds", sa.Integer(), server_default=sa.text("10"), nullable=False),
        sa.Column("message_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("messages_per_second", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("unique_chatters_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("user_participation_ratio", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("laugh_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("hype_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("clip_request_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("emote_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("cheer_bits", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("baseline_mean", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("baseline_std", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("z_score", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("is_anomaly", sa.Boolean(), server_default=sa.text("false"), nullable=False),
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
            name=op.f("fk_chat_metrics_channel_id_channels"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["stream_id"],
            ["streams.id"],
            name=op.f("fk_chat_metrics_stream_id_streams"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_chat_metrics")),
    )
    op.create_index(
        op.f("ix_chat_metrics_channel_id"), "chat_metrics", ["channel_id"], unique=False
    )
    op.create_index(
        op.f("ix_chat_metrics_stream_id"), "chat_metrics", ["stream_id"], unique=False
    )
    op.create_index(
        op.f("ix_chat_metrics_window_start"), "chat_metrics", ["window_start"], unique=False
    )
    op.create_index(
        op.f("ix_chat_metrics_window_end"), "chat_metrics", ["window_end"], unique=False
    )
    op.create_index(
        op.f("ix_chat_metrics_is_anomaly"), "chat_metrics", ["is_anomaly"], unique=False
    )


def downgrade() -> None:
    op.drop_table("chat_metrics")
