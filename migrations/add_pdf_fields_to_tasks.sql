-- Migration: Add PDF attachment fields to tasks table
-- Date: 2024-11-11
-- Purpose: Enable PDF attachments for tasks

-- Add PDF fields to tasks table (all nullable to avoid breaking existing data)
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS pdf_url TEXT,
ADD COLUMN IF NOT EXISTS pdf_filename VARCHAR(255),
ADD COLUMN IF NOT EXISTS pdf_file_size INTEGER,
ADD COLUMN IF NOT EXISTS pdf_uploaded_by_id VARCHAR REFERENCES users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS pdf_uploaded_at TIMESTAMP;

-- Optional: Add comments for documentation
COMMENT ON COLUMN tasks.pdf_url IS 'URL to uploaded PDF file in object storage (optional)';
COMMENT ON COLUMN tasks.pdf_filename IS 'Original filename of uploaded PDF';
COMMENT ON COLUMN tasks.pdf_file_size IS 'File size in bytes';
COMMENT ON COLUMN tasks.pdf_uploaded_by_id IS 'User who uploaded the PDF';
COMMENT ON COLUMN tasks.pdf_uploaded_at IS 'When the PDF was uploaded';