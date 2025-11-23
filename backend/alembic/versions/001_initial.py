"""Initial schema - create bookings table

Revision ID: 001_initial
Revises: 
Create Date: 2025-11-22

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '001_initial'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create update trigger function
    op.execute("""
    CREATE OR REPLACE FUNCTION public.update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = now();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql SET search_path = public;
    """)
    
    # Create bookings table
    op.create_table(
        'bookings',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False, server_default=sa.text('gen_random_uuid()')),
        sa.Column('booking_id', sa.String(), nullable=False),
        sa.Column('customer_email', sa.String(), nullable=True),
        sa.Column('customer_name', sa.String(), nullable=True),
        sa.Column('vehicle_category', sa.String(), nullable=True),
        sa.Column('pickup_location', sa.String(), nullable=True),
        sa.Column('pickup_date', sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column('return_location', sa.String(), nullable=True),
        sa.Column('return_date', sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column('base_price', sa.Numeric(10, 2), nullable=True),
        sa.Column('currency', sa.String(), server_default='EUR'),
        sa.Column('status', sa.String(), server_default='pending'),
        sa.Column('selected_vehicle_id', sa.String(), nullable=True),
        sa.Column('selected_vehicle_data', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('selected_protection_id', sa.String(), nullable=True),
        sa.Column('selected_protection_data', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('selected_addons', postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'[]'::jsonb")),
        sa.Column('total_price', sa.Numeric(10, 2), nullable=True),
        sa.Column('trip_purpose', sa.String(), nullable=True),
        sa.Column('number_of_travelers', sa.Numeric(), nullable=True),
        sa.Column('planned_activities', postgresql.ARRAY(sa.String()), nullable=True),
        sa.Column('special_requirements', sa.String(), nullable=True),
        sa.Column('budget_preference', sa.String(), nullable=True),
        sa.Column('driving_experience', sa.String(), nullable=True),
        sa.Column('additional_notes', sa.String(), nullable=True),
        sa.Column('raw_booking_data', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('booking_id')
    )

    
    # Create indexes
    op.create_index('idx_bookings_booking_id', 'bookings', ['booking_id'])
    op.create_index('idx_bookings_customer_email', 'bookings', ['customer_email'])
    op.create_index('idx_bookings_status', 'bookings', ['status'])
    
    # Create updated_at trigger
    op.execute("""
    CREATE TRIGGER update_bookings_updated_at
    BEFORE UPDATE ON public.bookings
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
    """)


def downgrade() -> None:
    op.drop_index('idx_bookings_status', table_name='bookings')
    op.drop_index('idx_bookings_customer_email', table_name='bookings')
    op.drop_index('idx_bookings_booking_id', table_name='bookings')
    op.execute("DROP TRIGGER IF EXISTS update_bookings_updated_at ON public.bookings;")
    op.drop_table('bookings')
    op.execute("DROP FUNCTION IF EXISTS public.update_updated_at_column();")
