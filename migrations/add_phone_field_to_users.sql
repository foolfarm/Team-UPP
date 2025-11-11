-- Add phone_number field to users table for Twilio SMS notifications
ALTER TABLE users 
ADD COLUMN phone_number VARCHAR(20);

-- Index for phone number (optional, for lookups)
CREATE INDEX idx_users_phone_number ON users(phone_number) WHERE phone_number IS NOT NULL;