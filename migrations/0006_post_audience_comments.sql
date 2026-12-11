ALTER TABLE posts ADD COLUMN IF NOT EXISTS audience TEXT NOT NULL DEFAULT 'anyone';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS comment_policy TEXT NOT NULL DEFAULT 'anyone';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS community_id BIGINT REFERENCES communities(id) ON DELETE SET NULL;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS original_post_id BIGINT REFERENCES posts(id) ON DELETE SET NULL;
ALTER TABLE posts ADD CONSTRAINT posts_audience_check CHECK (audience IN ('anyone','connections','community'));
ALTER TABLE posts ADD CONSTRAINT posts_comment_policy_check CHECK (comment_policy IN ('anyone','connections','off'));
CREATE INDEX IF NOT EXISTS idx_posts_audience_created ON posts(audience,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_community ON posts(community_id,created_at DESC);