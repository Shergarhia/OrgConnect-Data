ALTER TABLE posts ADD COLUMN IF NOT EXISTS last_date DATE;
CREATE INDEX IF NOT EXISTS idx_posts_last_date ON posts(last_date);