-- Create repository_files table for team file sharing
CREATE TABLE IF NOT EXISTS repository_files (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  filename VARCHAR(255) NOT NULL,
  file_url TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  content_type VARCHAR(100),
  uploaded_by_id VARCHAR NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_repository_files_uploaded_by ON repository_files(uploaded_by_id);
CREATE INDEX IF NOT EXISTS idx_repository_files_created_at ON repository_files(created_at DESC);