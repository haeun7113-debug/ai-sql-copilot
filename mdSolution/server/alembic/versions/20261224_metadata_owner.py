"""Add metadata ownership without changing existing dictionary tables.

Revision ID: 20261224_metadata_owner
Revises: None (first tracked revision)
"""
from alembic import op
import sqlalchemy as sa

revision = "20261224_metadata_owner"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "TB_METADATA_OWNER",
        sa.Column("RESOURCE_TYPE", sa.String(20), nullable=False),
        sa.Column("RESOURCE_ID", sa.Numeric(10, 0), nullable=False),
        sa.Column("USER_ID", sa.Numeric(10, 0), nullable=False),
        sa.PrimaryKeyConstraint("RESOURCE_TYPE", "RESOURCE_ID", name="PK_TB_METADATA_OWNER"),
        sa.ForeignKeyConstraint(["USER_ID"], ["SOLDESK_AI.TB_USER.ID"], name="FK_METADATA_OWNER_USER"),
        sa.CheckConstraint("RESOURCE_TYPE IN ('word', 'term', 'forbidden')", name="CK_METADATA_OWNER_TYPE"),
        schema="SOLDESK_AI",
    )


def downgrade():
    op.drop_table("TB_METADATA_OWNER", schema="SOLDESK_AI")
