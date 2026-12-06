"""Keep a bounded import history on each resonance board."""
from alembic import op
import sqlalchemy as sa

revision = "0040_resonance_history"
down_revision = "0039_memory_resonance"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "memory_resonance_boards",
        sa.Column("history", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade():
    op.drop_column("memory_resonance_boards", "history")
