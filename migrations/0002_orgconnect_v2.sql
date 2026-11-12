-- OrgConnect v2: communities, groups, institutional roles, messaging, notifications and evidence
CREATE TABLE communities (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  institution_type TEXT NOT NULL DEFAULT 'college',
  description TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  domain TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  subscription_status TEXT NOT NULL DEFAULT 'inactive',
  subscription_plan TEXT NOT NULL DEFAULT 'free',
  subscription_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE community_admins (
  id BIGSERIAL PRIMARY KEY,
  community_id BIGINT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(community_id,user_id)
);
CREATE TABLE community_memberships (
  id BIGSERIAL PRIMARY KEY,
  community_id BIGINT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  member_type TEXT NOT NULL DEFAULT 'student',
  member_status TEXT NOT NULL DEFAULT 'active',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(community_id,user_id)
);
CREATE TABLE community_groups (
  id BIGSERIAL PRIMARY KEY,
  community_id BIGINT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  group_type TEXT NOT NULL DEFAULT 'cohort',
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(community_id,name)
);
CREATE TABLE group_memberships (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES community_groups(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  added_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(group_id,user_id)
);
CREATE TABLE conversations (
  id BIGSERIAL PRIMARY KEY,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE conversation_members (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  UNIQUE(conversation_id,user_id)
);
CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ
);
CREATE TABLE notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE uploads (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  community_id BIGINT REFERENCES communities(id) ON DELETE SET NULL,
  academic_item_id BIGINT REFERENCES academic_items(id) ON DELETE SET NULL,
  storage_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  byte_size BIGINT NOT NULL,
  document_type TEXT NOT NULL DEFAULT 'supporting_document',
  visibility TEXT NOT NULL DEFAULT 'private',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE verification_requests (
  id BIGSERIAL PRIMARY KEY,
  academic_item_id BIGINT NOT NULL REFERENCES academic_items(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  community_id BIGINT REFERENCES communities(id) ON DELETE SET NULL,
  evidence_upload_id BIGINT REFERENCES uploads(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewer_id TEXT,
  reviewer_note TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_community_admins_user ON community_admins(user_id,community_id);
CREATE INDEX idx_community_members_user ON community_memberships(user_id,community_id);
CREATE INDEX idx_group_members_user ON group_memberships(user_id,group_id);
CREATE INDEX idx_messages_conversation ON messages(conversation_id,id DESC);
CREATE INDEX idx_notifications_user ON notifications(user_id,is_read,created_at DESC);
CREATE INDEX idx_uploads_user ON uploads(user_id,created_at DESC);
CREATE INDEX idx_verification_community ON verification_requests(community_id,status);