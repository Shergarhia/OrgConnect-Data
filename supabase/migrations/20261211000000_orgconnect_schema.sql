-- OrgConnect Supabase schema. Apply once to a new Supabase project.
-- App data is accessed only by the server using SUPABASE_DB_URL; browser clients use Supabase Auth.
CREATE TABLE public.users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  email_verified_at TIMESTAMPTZ,
  image TEXT,
  hatchable_user_id TEXT UNIQUE,
  google_sub TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.sync_orgconnect_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id,email,name,email_verified_at,image,google_sub,updated_at)
  VALUES (
    NEW.id::text,
    COALESCE(NEW.email,''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name',''),
    NEW.email_confirmed_at,
    COALESCE(NEW.raw_user_meta_data->>'avatar_url',NEW.raw_user_meta_data->>'picture',''),
    NEW.raw_user_meta_data->>'sub',
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email=EXCLUDED.email,
    name=EXCLUDED.name,
    email_verified_at=EXCLUDED.email_verified_at,
    image=EXCLUDED.image,
    google_sub=COALESCE(EXCLUDED.google_sub,public.users.google_sub),
    updated_at=now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_orgconnect ON auth.users;
CREATE TRIGGER on_auth_user_created_orgconnect
AFTER INSERT OR UPDATE OF email, raw_user_meta_data, email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_orgconnect_auth_user();

CREATE TABLE profiles (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  account_type TEXT NOT NULL DEFAULT 'professional',
  full_name TEXT NOT NULL DEFAULT '',
  headline TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  designation TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  skills TEXT[] NOT NULL DEFAULT '{}',
  research_interests TEXT[] NOT NULL DEFAULT '{}',
  profile_visibility TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE academic_items (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  title TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  verification_status TEXT NOT NULL DEFAULT 'self_declared',
  visibility TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE posts (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General Updates',
  attachment_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE post_likes (
  id BIGSERIAL PRIMARY KEY,
  post_id BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(post_id, user_id)
);
CREATE TABLE comments (
  id BIGSERIAL PRIMARY KEY,
  post_id BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE connections (
  id BIGSERIAL PRIMARY KEY,
  requester_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(requester_id, recipient_id)
);
CREATE TABLE follows (
  id BIGSERIAL PRIMARY KEY,
  follower_id TEXT NOT NULL,
  followed_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(follower_id, followed_id)
);
CREATE TABLE opportunities (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  organization TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Internship',
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  deadline DATE,
  application_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_profiles_name ON profiles(full_name);
CREATE INDEX idx_profiles_institution ON profiles(institution);
CREATE INDEX idx_academic_items_user_type ON academic_items(user_id, item_type);
CREATE INDEX idx_posts_created ON posts(created_at DESC);
CREATE INDEX idx_connections_recipient ON connections(recipient_id, status);
CREATE INDEX idx_opportunities_created ON opportunities(created_at DESC);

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

-- OrgConnect referral network
CREATE TABLE referral_offers (
 id BIGSERIAL PRIMARY KEY,
 community_id BIGINT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL,
 company_name TEXT NOT NULL,
 role_title TEXT NOT NULL DEFAULT '',
 work_location TEXT NOT NULL DEFAULT '',
 referral_type TEXT NOT NULL DEFAULT 'free',
 fee_amount NUMERIC(10,2),
 currency TEXT NOT NULL DEFAULT 'INR',
 notes TEXT NOT NULL DEFAULT '',
 is_available BOOLEAN NOT NULL DEFAULT true,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(community_id,user_id,company_name,role_title)
);
CREATE TABLE referral_requests (
 id BIGSERIAL PRIMARY KEY,
 offer_id BIGINT NOT NULL REFERENCES referral_offers(id) ON DELETE CASCADE,
 community_id BIGINT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
 requester_id TEXT NOT NULL,
 referrer_id TEXT NOT NULL,
 message TEXT NOT NULL DEFAULT '',
 resume_upload_id BIGINT REFERENCES uploads(id) ON DELETE SET NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 referrer_note TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK(requester_id <> referrer_id)
);
CREATE INDEX idx_referral_offers_search ON referral_offers(community_id,company_name,is_available,referral_type);
CREATE INDEX idx_referral_requests_referrer ON referral_requests(referrer_id,status,created_at DESC);
CREATE INDEX idx_referral_requests_requester ON referral_requests(requester_id,created_at DESC);

-- OrgConnect platform-level super administrator access
CREATE TABLE platform_super_admins (
 id BIGSERIAL PRIMARY KEY,
 user_id TEXT NOT NULL UNIQUE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE posts ADD COLUMN IF NOT EXISTS last_date DATE;
CREATE INDEX IF NOT EXISTS idx_posts_last_date ON posts(last_date);

ALTER TABLE posts ADD COLUMN IF NOT EXISTS audience TEXT NOT NULL DEFAULT 'anyone';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS comment_policy TEXT NOT NULL DEFAULT 'anyone';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS community_id BIGINT REFERENCES communities(id) ON DELETE SET NULL;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS original_post_id BIGINT REFERENCES posts(id) ON DELETE SET NULL;
ALTER TABLE posts ADD CONSTRAINT posts_audience_check CHECK (audience IN ('anyone','connections','community'));
ALTER TABLE posts ADD CONSTRAINT posts_comment_policy_check CHECK (comment_policy IN ('anyone','connections','off'));
CREATE INDEX IF NOT EXISTS idx_posts_audience_created ON posts(audience,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_community ON posts(community_id,created_at DESC);

CREATE TABLE IF NOT EXISTS post_shares (
 id bigserial PRIMARY KEY,
 post_id bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 user_id text NOT NULL,
 channel text NOT NULL CHECK (channel IN ('orgconnect','whatsapp','direct_message')),
 recipient_id text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_post_shares_post ON post_shares(post_id, created_at DESC);
-- Keep application tables inaccessible to browser roles. The Express server uses the
-- private PostgreSQL connection string and enforces user-level authorization in API handlers.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','profiles','academic_items','posts','post_likes','comments','connections','follows',
    'opportunities','communities','community_admins','community_memberships','community_groups',
    'group_memberships','conversations','conversation_members','messages','notifications','uploads',
    'verification_requests','referral_offers','referral_requests','platform_super_admins','post_shares'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES (
  'orgconnect-uploads','orgconnect-uploads',false,10485760,
  ARRAY['application/pdf','image/jpeg','image/png','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=10485760;

-- The Auth synchronization trigger is internal; prevent direct invocation through exposed roles.
REVOKE ALL ON FUNCTION public.sync_orgconnect_auth_user() FROM PUBLIC, anon, authenticated;
