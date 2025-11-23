-- Add trip details columns to bookings table for richer AI recommendations
ALTER TABLE bookings
ADD COLUMN trip_purpose TEXT,
ADD COLUMN number_of_travelers INTEGER,
ADD COLUMN planned_activities TEXT[],
ADD COLUMN special_requirements TEXT,
ADD COLUMN budget_preference TEXT CHECK (budget_preference IN ('budget', 'standard', 'premium', 'luxury')),
ADD COLUMN driving_experience TEXT CHECK (driving_experience IN ('beginner', 'comfortable', 'experienced')),
ADD COLUMN additional_notes TEXT;