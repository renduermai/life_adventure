"""Store verified source links for relationship resonance analysis."""
from alembic import op
import sqlalchemy as sa

revision = "0041_resonance_evidence"
down_revision = "0040_resonance_history"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "memory_resonance_boards",
        sa.Column("evidence", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade():
    op.drop_column("memory_resonance_boards", "evidence")
