"""Add administrator-granted dictionary permissions.

Revision ID: 20261224_metadata_grant
Revises: 20261224_metadata_owner
"""
from alembic import op
import sqlalchemy as sa

revision = "20261224_metadata_grant"
down_revision = "20261224_metadata_owner"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "TB_METADATA_GRANT",
        sa.Column("USER_ID", sa.Numeric(10, 0), nullable=False),
        sa.Column("RESOURCE_TYPE", sa.String(20), nullable=False),
        sa.Column("GRANTED_BY", sa.Numeric(10, 0), nullable=False),
        sa.Column("GRANTED_AT", sa.TIMESTAMP(), server_default=sa.func.current_timestamp(), nullable=False),
        sa.PrimaryKeyConstraint("USER_ID", "RESOURCE_TYPE", name="PK_TB_METADATA_GRANT"),
        sa.ForeignKeyConstraint(["USER_ID"], ["SOLDESK_AI.TB_USER.ID"], name="FK_METADATA_GRANT_USER"),
        sa.ForeignKeyConstraint(["GRANTED_BY"], ["SOLDESK_AI.TB_USER.ID"], name="FK_METADATA_GRANT_ADMIN"),
        sa.CheckConstraint("RESOURCE_TYPE IN ('word', 'term', 'forbidden')", name="CK_METADATA_GRANT_TYPE"),
        schema="SOLDESK_AI",
    )


def downgrade():
    op.drop_table("TB_METADATA_GRANT", schema="SOLDESK_AI")
