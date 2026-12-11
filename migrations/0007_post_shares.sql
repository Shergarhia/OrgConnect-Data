CREATE TABLE IF NOT EXISTS post_shares (
 id bigserial PRIMARY KEY,
 post_id bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 user_id text NOT NULL,
 channel text NOT NULL CHECK (channel IN ('orgconnect','whatsapp','direct_message')),
 recipient_id text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_post_shares_post ON post_shares(post_id, created_at DESC);