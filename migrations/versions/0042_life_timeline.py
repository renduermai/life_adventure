"""Store private per-user timeline configuration and records."""
from alembic import op
import sqlalchemy as sa

revision = "0042_life_timeline"
down_revision = "0041_resonance_evidence"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "life_timelines",
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("data", sa.JSON(), nullable=False),
    )
    op.execute("ALTER TABLE life_timelines ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("life_timelines")
