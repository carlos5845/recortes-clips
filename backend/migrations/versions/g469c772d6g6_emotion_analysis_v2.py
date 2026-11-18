"""emotion analysis v2: shock, intensity, keywords, moment breakdown, engine settings

Revision ID: g469c772d6g6
Revises: a712e589c3d4
Create Date: 2026-11-18 15:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "g469c772d6g6"
down_revision: Union[str, None] = "a712e589c3d4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # chat_metrics
    op.add_column("chat_metrics", sa.Column("shock_count", sa.Integer(), server_default="0", nullable=False))
    op.add_column("chat_metrics", sa.Column("avg_intensity", sa.Float(), server_default="0", nullable=False))
    op.add_column("chat_metrics", sa.Column("reaction_ratio", sa.Float(), server_default="0", nullable=False))
    op.add_column("chat_metrics", sa.Column("top_keywords", sa.JSON(), nullable=True))
    op.create_index(
        "ix_chat_metrics_channel_window", "chat_metrics", ["channel_id", "window_start"], unique=False
    )

    # detected_moments
    op.add_column("detected_moments", sa.Column("secondary_category", sa.String(50), nullable=True))
    for col in ("laugh_count", "hype_count", "shock_count", "clip_request_count"):
        op.add_column("detected_moments", sa.Column(col, sa.Integer(), server_default="0", nullable=False))
    op.add_column("detected_moments", sa.Column("peak_z_score", sa.Float(), server_default="0", nullable=False))
    op.add_column("detected_moments", sa.Column("top_keywords", sa.JSON(), nullable=True))
    op.add_column("detected_moments", sa.Column("sample_messages", sa.JSON(), nullable=True))

    # system_settings
    op.add_column("system_settings", sa.Column("min_unique_chatters", sa.Integer(), server_default="3", nullable=False))
    op.add_column("system_settings", sa.Column("min_messages_per_window", sa.Integer(), server_default="5", nullable=False))
    op.add_column("system_settings", sa.Column("emotion_burst_ratio", sa.Float(), server_default="0.45", nullable=False))


def downgrade() -> None:
    for col in ("emotion_burst_ratio", "min_messages_per_window", "min_unique_chatters"):
        op.drop_column("system_settings", col)
    for col in (
        "sample_messages", "top_keywords", "peak_z_score", "clip_request_count",
        "shock_count", "hype_count", "laugh_count", "secondary_category",
    ):
        op.drop_column("detected_moments", col)
    op.drop_index("ix_chat_metrics_channel_window", table_name="chat_metrics")
    for col in ("top_keywords", "reaction_ratio", "avg_intensity", "shock_count"):
        op.drop_column("chat_metrics", col)
