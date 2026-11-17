"""create detected moments and scores tables

Revision ID: e247a550b4e4
Revises: d136f449a3d3
Create Date: 2026-11-17 10:18:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e247a550b4e4"
down_revision: str | Sequence[str] | None = "d136f449a3d3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # 1. detected_moments
    op.create_table(
        "detected_moments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("channel_id", sa.Uuid(), nullable=False),
        sa.Column("stream_id", sa.Uuid(), nullable=True),
        sa.Column("start_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("peak_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("duration_seconds", sa.Integer(), server_default=sa.text("30"), nullable=False),
        sa.Column("total_messages", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("unique_users", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("peak_mps", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("primary_category", sa.String(length=50), server_default="highlight", nullable=False),
        sa.Column("summary_label", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), server_default="detected", nullable=False),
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
            name=op.f("fk_detected_moments_channel_id_channels"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["stream_id"],
            ["streams.id"],
            name=op.f("fk_detected_moments_stream_id_streams"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_detected_moments")),
    )
    op.create_index(
        op.f("ix_detected_moments_channel_id"), "detected_moments", ["channel_id"], unique=False
    )
    op.create_index(
        op.f("ix_detected_moments_stream_id"), "detected_moments", ["stream_id"], unique=False
    )
    op.create_index(
        op.f("ix_detected_moments_start_time"), "detected_moments", ["start_time"], unique=False
    )
    op.create_index(
        op.f("ix_detected_moments_end_time"), "detected_moments", ["end_time"], unique=False
    )

    # 2. moment_scores
    op.create_table(
        "moment_scores",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("moment_id", sa.Uuid(), nullable=False),
        sa.Column("vms_score", sa.Float(), nullable=False),
        sa.Column("classification", sa.String(length=50), nullable=False),
        sa.Column("m_score", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("u_score", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("r_score", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("s_score", sa.Float(), server_default=sa.text("0.0"), nullable=False),
        sa.Column("p_score", sa.Float(), server_default=sa.text("0.0"), nullable=False),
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
            ["moment_id"],
            ["detected_moments.id"],
            name=op.f("fk_moment_scores_moment_id_detected_moments"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_moment_scores")),
    )
    op.create_index(
        op.f("ix_moment_scores_moment_id"), "moment_scores", ["moment_id"], unique=True
    )
    op.create_index(
        op.f("ix_moment_scores_vms_score"), "moment_scores", ["vms_score"], unique=False
    )


def downgrade() -> None:
    op.drop_table("moment_scores")
    op.drop_table("detected_moments")
