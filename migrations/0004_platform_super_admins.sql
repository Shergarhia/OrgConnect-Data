-- OrgConnect platform-level super administrator access
CREATE TABLE platform_super_admins (
 id BIGSERIAL PRIMARY KEY,
 user_id TEXT NOT NULL UNIQUE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);