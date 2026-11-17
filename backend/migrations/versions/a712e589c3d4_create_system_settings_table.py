"""create system settings table

Revision ID: a712e589c3d4
Revises: f358b661c5f5
Create Date: 2026-11-17 10:35:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a712e589c3d4'
down_revision: Union[str, None] = 'f358b661c5f5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'system_settings',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('min_z_score', sa.Float(), nullable=False),
        sa.Column('default_clip_duration', sa.Integer(), nullable=False),
        sa.Column('min_vms_score', sa.Float(), nullable=False),
        sa.Column('lead_seconds', sa.Integer(), nullable=False),
        sa.Column('tail_seconds', sa.Integer(), nullable=False),
        sa.Column('auto_generate_clips', sa.Boolean(), nullable=False),
        sa.Column('cooldown_seconds', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )


def downgrade() -> None:
    op.drop_table('system_settings')
