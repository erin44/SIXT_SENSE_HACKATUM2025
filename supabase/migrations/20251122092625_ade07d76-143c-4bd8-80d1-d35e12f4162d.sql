-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create bookings table to store SIXT booking data
CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id TEXT UNIQUE NOT NULL,
  customer_email TEXT,
  customer_name TEXT,
  vehicle_category TEXT,
  pickup_location TEXT,
  pickup_date TIMESTAMPTZ,
  return_location TEXT,
  return_date TIMESTAMPTZ,
  base_price DECIMAL(10,2),
  currency TEXT DEFAULT 'EUR',
  status TEXT DEFAULT 'pending',
  
  -- Selected options
  selected_vehicle_id TEXT,
  selected_vehicle_data JSONB,
  selected_protection_id TEXT,
  selected_protection_data JSONB,
  selected_addons JSONB DEFAULT '[]'::jsonb,
  
  -- Pricing
  total_price DECIMAL(10,2),
  
  -- Raw API response for reference
  raw_booking_data JSONB,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Allow public read access for demo purposes
CREATE POLICY "Allow public read access to bookings"
ON public.bookings
FOR SELECT
USING (true);

-- Allow public insert access
CREATE POLICY "Allow public insert access to bookings"
ON public.bookings
FOR INSERT
WITH CHECK (true);

-- Allow public update access
CREATE POLICY "Allow public update access to bookings"
ON public.bookings
FOR UPDATE
USING (true);

-- Create indexes
CREATE INDEX idx_bookings_booking_id ON public.bookings(booking_id);
CREATE INDEX idx_bookings_customer_email ON public.bookings(customer_email);
CREATE INDEX idx_bookings_status ON public.bookings(status);

-- Create updated_at trigger
CREATE TRIGGER update_bookings_updated_at
BEFORE UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();