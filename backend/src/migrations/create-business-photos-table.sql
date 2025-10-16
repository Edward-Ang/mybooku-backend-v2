-- Create business_photos table
CREATE TABLE business_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    source_url TEXT NOT NULL,
    alt_text TEXT,
    is_primary BOOLEAN DEFAULT FALSE,
    display_order INTEGER NOT NULL DEFAULT 0,
    file_size INTEGER,
    file_type VARCHAR(50),
    original_filename TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX idx_business_photos_business_id ON business_photos(business_id);
CREATE INDEX idx_business_photos_is_primary ON business_photos(business_id, is_primary);
CREATE INDEX idx_business_photos_display_order ON business_photos(business_id, display_order);

-- Ensure only one primary photo per business
CREATE UNIQUE INDEX idx_business_photos_unique_primary 
ON business_photos(business_id) 
WHERE is_primary = TRUE;

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_business_photos_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_business_photos_updated_at
    BEFORE UPDATE ON business_photos
    FOR EACH ROW
    EXECUTE FUNCTION update_business_photos_updated_at();