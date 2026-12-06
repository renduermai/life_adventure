"""Persist the per-user relationship resonance board."""
from alembic import op
import sqlalchemy as sa

revision = "0039_memory_resonance"
down_revision = "0038_root_development"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "memory_resonance_boards",
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("sections", sa.JSON(), nullable=False),
        sa.CheckConstraint("revision >= 1", name="ck_memory_resonance_revision"),
    )


def downgrade():
    op.drop_table("memory_resonance_boards")
