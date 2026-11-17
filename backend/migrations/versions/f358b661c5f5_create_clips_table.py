"""create clips table

Revision ID: f358b661c5f5
Revises: e247a550b4e4
Create Date: 2026-11-17 10:28:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f358b661c5f5'
down_revision: Union[str, None] = 'e247a550b4e4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'clips',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('channel_id', sa.Uuid(), nullable=False),
        sa.Column('stream_id', sa.Uuid(), nullable=True),
        sa.Column('moment_id', sa.Uuid(), nullable=True),
        sa.Column('twitch_clip_id', sa.String(length=100), nullable=True),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('vod_id', sa.String(length=100), nullable=True),
        sa.Column('vod_offset_seconds', sa.Integer(), nullable=False),
        sa.Column('start_offset_seconds', sa.Integer(), nullable=False),
        sa.Column('duration_seconds', sa.Integer(), nullable=False),
        sa.Column('url', sa.String(length=500), nullable=False),
        sa.Column('embed_url', sa.String(length=500), nullable=True),
        sa.Column('thumbnail_url', sa.String(length=500), nullable=True),
        sa.Column('download_url', sa.String(length=500), nullable=True),
        sa.Column('status', sa.String(length=50), nullable=False),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.Column('clip_type', sa.String(length=50), nullable=False),
        sa.Column('vms_score', sa.Float(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['channel_id'], ['channels.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['moment_id'], ['detected_moments.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['stream_id'], ['streams.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_clips_channel_id'), 'clips', ['channel_id'], unique=False)
    op.create_index(op.f('ix_clips_moment_id'), 'clips', ['moment_id'], unique=False)
    op.create_index(op.f('ix_clips_status'), 'clips', ['status'], unique=False)
    op.create_index(op.f('ix_clips_stream_id'), 'clips', ['stream_id'], unique=False)
    op.create_index(op.f('ix_clips_twitch_clip_id'), 'clips', ['twitch_clip_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_clips_twitch_clip_id'), table_name='clips')
    op.drop_index(op.f('ix_clips_stream_id'), table_name='clips')
    op.drop_index(op.f('ix_clips_status'), table_name='clips')
    op.drop_index(op.f('ix_clips_moment_id'), table_name='clips')
    op.drop_index(op.f('ix_clips_channel_id'), table_name='clips')
    op.drop_table('clips')
