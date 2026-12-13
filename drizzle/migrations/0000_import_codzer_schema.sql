CREATE TYPE public.app_role AS ENUM ('admin','moderator','user');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  email text NOT NULL DEFAULT '', username text NOT NULL DEFAULT '', display_name text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '', photo_url text NOT NULL DEFAULT '', legacy_uid text,
  cover_url text NOT NULL DEFAULT '', job_title text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '', website text NOT NULL DEFAULT '',
  github_username text NOT NULL DEFAULT '', skills_tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE UNIQUE INDEX profiles_username_unique_idx ON public.profiles (lower(username)) WHERE username <> '';

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles read" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;


CREATE TABLE public.legacy_user_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), legacy_uid text NOT NULL UNIQUE, email text NOT NULL,
  username text NOT NULL DEFAULT '', display_name text NOT NULL DEFAULT '', bio text NOT NULL DEFAULT '',
  photo_url text NOT NULL DEFAULT '', is_admin boolean NOT NULL DEFAULT false,
  claimed_by uuid, claimed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.legacy_user_imports TO service_role;
ALTER TABLE public.legacy_user_imports ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.chats (
  id text PRIMARY KEY, url_id text NOT NULL, user_id uuid NOT NULL,
  description text NOT NULL DEFAULT '', messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  model text NOT NULL DEFAULT '', provider text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chats TO authenticated;
GRANT ALL ON public.chats TO service_role;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own chats" ON public.chats FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX chats_user_updated_idx ON public.chats (user_id, updated_at DESC);

CREATE TABLE public.projects (
  id text PRIMARY KEY, owner_id uuid NOT NULL, name text NOT NULL DEFAULT 'Untitled',
  sandbox_id text, sandbox_status text NOT NULL DEFAULT 'none', storage_backend text NOT NULL DEFAULT 'database',
  migration_status text NOT NULL DEFAULT 'none', volume_id text, volume_name text NOT NULL DEFAULT '',
  volume_subpath text NOT NULL DEFAULT '', total_bytes bigint NOT NULL DEFAULT 0, total_files integer NOT NULL DEFAULT 0,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  description text NOT NULL DEFAULT '', published_at timestamptz,
  last_active_at timestamptz NOT NULL DEFAULT now(), last_stopped_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own projects" ON public.projects FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE INDEX projects_public_owner_idx ON public.projects (owner_id, published_at DESC) WHERE visibility = 'public';

CREATE TABLE public.project_files (
  id text PRIMARY KEY, project_id text NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL, relative_path text NOT NULL, content text NOT NULL DEFAULT '',
  mime_type text NOT NULL DEFAULT 'text/plain', size_bytes bigint NOT NULL DEFAULT 0,
  storage_location text NOT NULL DEFAULT 'database', updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_files TO authenticated;
GRANT ALL ON public.project_files TO service_role;
ALTER TABLE public.project_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own files" ON public.project_files FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE TABLE public.project_secrets (
  project_id text NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE, name text NOT NULL,
  owner_id uuid NOT NULL, encrypted_value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, name)
);
GRANT ALL ON public.project_secrets TO service_role;
ALTER TABLE public.project_secrets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.workspace_sessions (
  id text PRIMARY KEY, project_id text NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL, sandbox_id text, status text NOT NULL DEFAULT 'active',
  last_heartbeat_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_sessions TO authenticated;
GRANT ALL ON public.workspace_sessions TO service_role;
ALTER TABLE public.workspace_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sessions" ON public.workspace_sessions FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE TABLE public.cloud_projects (
  project_id text PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE, owner_id uuid NOT NULL,
  api_key text NOT NULL, backend text NOT NULL DEFAULT 'codzer', supabase_url text, supabase_key text,
  supabase_project_ref text, supabase_project_name text, supabase_organization_slug text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.cloud_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id text NOT NULL REFERENCES public.cloud_projects(project_id) ON DELETE CASCADE,
  owner_id uuid NOT NULL, name text NOT NULL, columns jsonb NOT NULL DEFAULT '[]'::jsonb,
  read_access text NOT NULL DEFAULT 'public', write_access text NOT NULL DEFAULT 'auth',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, name)
);
CREATE TABLE public.cloud_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id text NOT NULL REFERENCES public.cloud_projects(project_id) ON DELETE CASCADE,
  owner_id uuid NOT NULL, email text NOT NULL, password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, email)
);
CREATE TABLE public.cloud_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id text NOT NULL, table_name text NOT NULL,
  owner_id uuid NOT NULL, app_user_id uuid REFERENCES public.cloud_users(id) ON DELETE SET NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (project_id, table_name) REFERENCES public.cloud_tables(project_id, name) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE public.cloud_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id text NOT NULL REFERENCES public.cloud_projects(project_id) ON DELETE CASCADE,
  owner_id uuid NOT NULL, app_user_id uuid REFERENCES public.cloud_users(id) ON DELETE SET NULL,
  path text NOT NULL, mime_type text NOT NULL DEFAULT 'application/octet-stream', size_bytes bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (project_id, path)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cloud_projects, public.cloud_tables, public.cloud_rows, public.cloud_files TO authenticated;
GRANT ALL ON public.cloud_projects, public.cloud_tables, public.cloud_rows, public.cloud_files, public.cloud_users TO service_role;
ALTER TABLE public.cloud_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cloud_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cloud_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cloud_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cloud_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own cloud projects" ON public.cloud_projects FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own cloud tables" ON public.cloud_tables FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own cloud rows" ON public.cloud_rows FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own cloud files" ON public.cloud_files FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE TABLE public.supabase_oauth_states (
  state_hash text PRIMARY KEY, user_id uuid NOT NULL,
  project_id text NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  code_verifier_ciphertext text NOT NULL, redirect_uri text NOT NULL,
  expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.supabase_oauth_states TO service_role;
ALTER TABLE public.supabase_oauth_states ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.supabase_oauth_connections (
  user_id uuid PRIMARY KEY, access_token_ciphertext text NOT NULL, refresh_token_ciphertext text NOT NULL,
  expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.supabase_oauth_connections TO service_role;
ALTER TABLE public.supabase_oauth_connections ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_skills TO authenticated;
GRANT ALL ON public.user_skills TO service_role;
ALTER TABLE public.user_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own skills" ON public.user_skills FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.github_connections (
  user_id uuid PRIMARY KEY,
  login text NOT NULL DEFAULT '',
  avatar_url text NOT NULL DEFAULT '',
  token_ciphertext text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.github_connections TO service_role;
ALTER TABLE public.github_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "avatars readable" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'avatars');
CREATE POLICY "avatar owner insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "avatar owner update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "avatar owner delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE OR REPLACE FUNCTION public.search_public_profiles(p_query text DEFAULT '', p_limit integer DEFAULT 30)
RETURNS TABLE (
  id uuid, username text, display_name text, bio text, photo_url text, cover_url text,
  job_title text, location text, website text, github_username text, skills_tags text[],
  created_at timestamptz, public_projects bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.username, p.display_name, p.bio, p.photo_url, p.cover_url,
    p.job_title, p.location, p.website, p.github_username, p.skills_tags, p.created_at,
    (SELECT count(*) FROM public.projects pr WHERE pr.owner_id = p.id AND pr.visibility = 'public') AS public_projects
  FROM public.profiles p
  WHERE trim(COALESCE(p_query, '')) = ''
    OR p.display_name ILIKE '%' || trim(p_query) || '%'
    OR p.username ILIKE '%' || trim(p_query) || '%'
    OR p.job_title ILIKE '%' || trim(p_query) || '%'
    OR EXISTS (SELECT 1 FROM unnest(p.skills_tags) tag WHERE tag ILIKE '%' || trim(p_query) || '%')
  ORDER BY public_projects DESC, p.display_name ASC, p.created_at DESC
  LIMIT least(50, greatest(1, COALESCE(p_limit, 30)));
$$;

CREATE OR REPLACE FUNCTION public.get_public_profile(p_username text)
RETURNS TABLE (
  id uuid, username text, display_name text, bio text, photo_url text, cover_url text,
  job_title text, location text, website text, github_username text, skills_tags text[],
  created_at timestamptz, public_projects bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.username, p.display_name, p.bio, p.photo_url, p.cover_url,
    p.job_title, p.location, p.website, p.github_username, p.skills_tags, p.created_at,
    (SELECT count(*) FROM public.projects pr WHERE pr.owner_id = p.id AND pr.visibility = 'public') AS public_projects
  FROM public.profiles p
  WHERE lower(p.username) = lower(trim(p_username))
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.list_public_projects(p_owner_id uuid)
RETURNS TABLE (
  id text, name text, description text, total_files integer, total_bytes bigint,
  updated_at timestamptz, published_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT pr.id, pr.name, pr.description, pr.total_files, pr.total_bytes, pr.updated_at, pr.published_at
  FROM public.projects pr
  WHERE pr.owner_id = p_owner_id AND pr.visibility = 'public'
  ORDER BY pr.published_at DESC NULLS LAST, pr.updated_at DESC
  LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION public.get_public_project(p_project_id text)
RETURNS TABLE (
  id text, owner_id uuid, name text, description text, total_files integer, total_bytes bigint,
  updated_at timestamptz, published_at timestamptz,
  owner_username text, owner_display_name text, owner_photo_url text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT pr.id, pr.owner_id, pr.name, pr.description, pr.total_files, pr.total_bytes,
    pr.updated_at, pr.published_at, p.username, p.display_name, p.photo_url
  FROM public.projects pr
  JOIN public.profiles p ON p.id = pr.owner_id
  WHERE pr.id = p_project_id AND pr.visibility = 'public'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.list_public_project_files(p_project_id text)
RETURNS TABLE (relative_path text, content text, mime_type text, size_bytes bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT pf.relative_path, pf.content, pf.mime_type, pf.size_bytes
  FROM public.project_files pf
  WHERE pf.project_id = p_project_id
    AND EXISTS (SELECT 1 FROM public.projects pr WHERE pr.id = pf.project_id AND pr.visibility = 'public')
  ORDER BY pf.relative_path
  LIMIT 500;
$$;

REVOKE ALL ON FUNCTION public.search_public_profiles(text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_profile(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_public_projects(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_project(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_public_project_files(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_public_profiles(text, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_profile(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.list_public_projects(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_project(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.list_public_project_files(text) TO anon, authenticated, service_role;

CREATE TABLE public.community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('post', 'reel')),
  body TEXT NOT NULL DEFAULT '' CHECK (char_length(body) <= 2200),
  media_path TEXT,
  media_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (char_length(btrim(body)) > 0 OR media_path IS NOT NULL),
  CHECK (
    (kind = 'reel' AND media_path IS NOT NULL AND media_type LIKE 'video/%')
    OR
    (kind = 'post' AND (
      (media_path IS NULL AND media_type IS NULL)
      OR (media_path IS NOT NULL AND media_type LIKE 'image/%')
    ))
  )
);
GRANT SELECT ON public.community_posts TO anon;
GRANT SELECT, INSERT, DELETE ON public.community_posts TO authenticated;
GRANT ALL ON public.community_posts TO service_role;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Community posts are publicly readable" ON public.community_posts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Members can publish their own community posts" ON public.community_posts FOR INSERT TO authenticated WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors can delete their own community posts" ON public.community_posts FOR DELETE TO authenticated USING (author_id = (select auth.uid()));

CREATE TABLE public.community_likes (
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.community_likes TO authenticated;
GRANT ALL ON public.community_likes TO service_role;
ALTER TABLE public.community_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can read their own community likes" ON public.community_likes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Members can add their own community likes" ON public.community_likes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Members can remove their own community likes" ON public.community_likes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.community_comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.community_comments TO authenticated;
GRANT ALL ON public.community_comments TO service_role;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Community comments are publicly readable" ON public.community_comments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Members can add their own community comments" ON public.community_comments FOR INSERT TO authenticated WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors can delete their own community comments" ON public.community_comments FOR DELETE TO authenticated USING (author_id = (select auth.uid()));

CREATE INDEX community_posts_created_at_idx ON public.community_posts (created_at DESC);
CREATE INDEX community_posts_author_created_idx ON public.community_posts (author_id, created_at DESC);
CREATE INDEX community_likes_user_post_idx ON public.community_likes (user_id, post_id);
CREATE INDEX community_comments_post_created_idx ON public.community_comments (post_id, created_at);
CREATE INDEX community_comments_author_idx ON public.community_comments (author_id);

CREATE FUNCTION public.list_community_posts(p_limit INTEGER DEFAULT 50, p_kind TEXT DEFAULT NULL, p_post_id UUID DEFAULT NULL)
RETURNS TABLE (
  id UUID, kind TEXT, body TEXT, media_path TEXT, media_type TEXT, created_at TIMESTAMPTZ,
  author_id UUID, author_username TEXT, author_display_name TEXT, author_photo_url TEXT,
  like_count BIGINT, comment_count BIGINT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.kind, p.body, p.media_path, p.media_type, p.created_at,
    pr.id, pr.username, pr.display_name, pr.photo_url,
    (SELECT count(*) FROM public.community_likes l WHERE l.post_id = p.id),
    (SELECT count(*) FROM public.community_comments c WHERE c.post_id = p.id)
  FROM public.community_posts p
  JOIN public.profiles pr ON pr.id = p.author_id
  WHERE (p_kind IS NULL OR p.kind = p_kind) AND (p_post_id IS NULL OR p.id = p_post_id)
  ORDER BY p.created_at DESC LIMIT least(greatest(p_limit, 1), 100);
$$;
REVOKE EXECUTE ON FUNCTION public.list_community_posts(INTEGER, TEXT, UUID) FROM public;
GRANT EXECUTE ON FUNCTION public.list_community_posts(INTEGER, TEXT, UUID) TO anon, authenticated, service_role;

CREATE FUNCTION public.list_community_comments(p_post_id UUID)
RETURNS TABLE (
  id UUID, post_id UUID, body TEXT, created_at TIMESTAMPTZ,
  author_id UUID, author_username TEXT, author_display_name TEXT, author_photo_url TEXT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT c.id, c.post_id, c.body, c.created_at, pr.id, pr.username, pr.display_name, pr.photo_url
  FROM public.community_comments c
  JOIN public.profiles pr ON pr.id = c.author_id
  WHERE c.post_id = p_post_id ORDER BY c.created_at ASC;
$$;
REVOKE EXECUTE ON FUNCTION public.list_community_comments(UUID) FROM public;
GRANT EXECUTE ON FUNCTION public.list_community_comments(UUID) TO anon, authenticated, service_role;

CREATE POLICY "Community media is publicly readable" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'community-media');
CREATE POLICY "Members can upload community media to their folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'community-media' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Members can delete community media from their folder" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'community-media' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE TABLE public.dm_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_b uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_a < user_b),
  UNIQUE (user_a, user_b)
);
GRANT SELECT ON public.dm_conversations TO authenticated;
GRANT ALL ON public.dm_conversations TO service_role;
ALTER TABLE public.dm_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read conversations" ON public.dm_conversations FOR SELECT TO authenticated
  USING ((select auth.uid()) IN (user_a, user_b));

CREATE TABLE public.dm_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.dm_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX dm_messages_conv_created_idx ON public.dm_messages (conversation_id, created_at);
CREATE INDEX dm_messages_recipient_unread_idx ON public.dm_messages (recipient_id) WHERE read_at IS NULL;
GRANT SELECT, INSERT ON public.dm_messages TO authenticated;
GRANT UPDATE (read_at) ON public.dm_messages TO authenticated;
GRANT ALL ON public.dm_messages TO service_role;
ALTER TABLE public.dm_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read messages" ON public.dm_messages FOR SELECT TO authenticated
  USING ((select auth.uid()) IN (sender_id, recipient_id));
CREATE POLICY "Participants send messages" ON public.dm_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (select auth.uid()) AND sender_id <> recipient_id
    AND EXISTS (SELECT 1 FROM public.dm_conversations c WHERE c.id = conversation_id
      AND least(sender_id, recipient_id) = c.user_a AND greatest(sender_id, recipient_id) = c.user_b)
  );
CREATE POLICY "Recipient marks read" ON public.dm_messages FOR UPDATE TO authenticated
  USING (recipient_id = (select auth.uid())) WITH CHECK (recipient_id = (select auth.uid()));

CREATE FUNCTION public.dm_touch_conversation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.dm_conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  RETURN NEW;
END $$;
CREATE TRIGGER dm_messages_touch AFTER INSERT ON public.dm_messages FOR EACH ROW EXECUTE FUNCTION public.dm_touch_conversation();

CREATE FUNCTION public.start_dm_conversation(p_other uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); conv uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_other IS NULL OR p_other = me THEN RAISE EXCEPTION 'Invalid recipient'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_other) THEN RAISE EXCEPTION 'User not found'; END IF;
  INSERT INTO public.dm_conversations (user_a, user_b) VALUES (least(me, p_other), greatest(me, p_other))
    ON CONFLICT (user_a, user_b) DO NOTHING;
  SELECT id INTO conv FROM public.dm_conversations WHERE user_a = least(me, p_other) AND user_b = greatest(me, p_other);
  RETURN conv;
END $$;
REVOKE ALL ON FUNCTION public.start_dm_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_dm_conversation(uuid) TO authenticated;

CREATE FUNCTION public.list_dm_conversations()
RETURNS TABLE (
  id uuid, last_message_at timestamptz, other_id uuid, other_username text, other_display_name text,
  other_photo_url text, other_job_title text, last_body text, last_sender_id uuid, unread_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.last_message_at, p.id, p.username, p.display_name, p.photo_url, p.job_title,
    lm.body, lm.sender_id,
    (SELECT count(*) FROM public.dm_messages m WHERE m.conversation_id = c.id AND m.recipient_id = auth.uid() AND m.read_at IS NULL)
  FROM public.dm_conversations c
  JOIN public.profiles p ON p.id = CASE WHEN c.user_a = auth.uid() THEN c.user_b ELSE c.user_a END
  LEFT JOIN LATERAL (SELECT m.body, m.sender_id FROM public.dm_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) lm ON true
  WHERE auth.uid() IN (c.user_a, c.user_b)
  ORDER BY c.last_message_at DESC
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.list_dm_conversations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_dm_conversations() TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.dm_messages;

CREATE TABLE public.native_builds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  platform text NOT NULL,
  repo text NOT NULL,
  commit_sha text NOT NULL,
  run_id bigint,
  run_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'queued',
  artifacts jsonb NOT NULL DEFAULT '[]'::jsonb,
  failure_log text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.native_builds TO authenticated;
GRANT ALL ON public.native_builds TO service_role;
ALTER TABLE public.native_builds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own native builds" ON public.native_builds FOR ALL TO authenticated USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);
CREATE INDEX native_builds_project_created_idx ON public.native_builds (project_id, created_at DESC);

CREATE TABLE public.subscriptions (
  user_id uuid PRIMARY KEY,
  plan text NOT NULL CHECK (plan IN ('starter','pro','enterprise')),
  expires_at timestamptz,
  source text NOT NULL DEFAULT 'payment' CHECK (source IN ('payment','granted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own subscription" ON public.subscriptions FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.usage_daily (
  user_id uuid NOT NULL,
  day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('ai','build')),
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (user_id, day, kind)
);
GRANT SELECT ON public.usage_daily TO authenticated;
GRANT ALL ON public.usage_daily TO service_role;
ALTER TABLE public.usage_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own usage" ON public.usage_daily FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan text NOT NULL CHECK (plan IN ('starter','pro','enterprise')),
  lamports bigint NOT NULL CHECK (lamports > 0),
  reference text NOT NULL UNIQUE,
  wallet text NOT NULL,
  signature text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz
);
CREATE INDEX payments_user_id_idx ON public.payments (user_id, created_at DESC);
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own payments" ON public.payments FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.consume_usage(_user uuid, _kind text, _limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _count integer;
BEGIN
  IF _limit IS NULL OR _limit <= 0 THEN RETURN false; END IF;
  INSERT INTO public.usage_daily (user_id, day, kind, count)
  VALUES (_user, (now() AT TIME ZONE 'utc')::date, _kind, 1)
  ON CONFLICT (user_id, day, kind)
  DO UPDATE SET count = public.usage_daily.count + 1
  WHERE public.usage_daily.count < _limit
  RETURNING count INTO _count;
  RETURN _count IS NOT NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_usage(_user uuid, _kind text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.usage_daily SET count = count - 1
  WHERE user_id = _user AND day = (now() AT TIME ZONE 'utc')::date AND kind = _kind AND count > 0;
$$;

REVOKE ALL ON FUNCTION public.consume_usage(uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_usage(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_usage(uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_usage(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.grant_owner_plan()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF lower(NEW.email) = 'almeflehabdalrhman33@gmail.com' THEN
    INSERT INTO public.subscriptions (user_id, plan, expires_at, source)
    VALUES (NEW.id, 'enterprise', NULL, 'granted') ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_profile_created_grant_owner AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.grant_owner_plan();

ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false;
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS folder text CHECK (char_length(folder) <= 80);
CREATE POLICY "Own chat image uploads" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Own chat image reads" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Own chat image deletes" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE TABLE public.project_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  label text NOT NULL DEFAULT '' CHECK (char_length(label) <= 200),
  files jsonb NOT NULL DEFAULT '{}'::jsonb,
  file_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_checkpoints_project_created_idx ON public.project_checkpoints (project_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.project_checkpoints TO authenticated;
GRANT ALL ON public.project_checkpoints TO service_role;
ALTER TABLE public.project_checkpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own checkpoints" ON public.project_checkpoints FOR ALL TO authenticated USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typname='app_role') THEN CREATE TYPE public.app_role AS ENUM ('admin','moderator','user'); END IF; END $$;

ALTER TABLE public.profiles ADD COLUMN account_type text NOT NULL DEFAULT 'builder';
ALTER TABLE public.profiles ADD CONSTRAINT profiles_account_type_check CHECK (account_type IN ('builder', 'business'));


CREATE TABLE public.funding_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL UNIQUE REFERENCES public.projects(id) ON DELETE CASCADE,
  founder_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tagline text NOT NULL CHECK (char_length(btrim(tagline)) BETWEEN 5 AND 160),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 40 AND 2500),
  category text NOT NULL CHECK (category IN ('ai', 'saas', 'fintech', 'health', 'education', 'commerce', 'developer_tools', 'consumer', 'other')),
  stage text NOT NULL CHECK (stage IN ('idea', 'mvp', 'launched', 'growth')),
  funding_goal_usd integer NOT NULL CHECK (funding_goal_usd BETWEEN 1000 AND 100000000),
  equity_offered numeric(5,2) NOT NULL CHECK (equity_offered > 0 AND equity_offered <= 100),
  traction text NOT NULL DEFAULT '' CHECK (char_length(traction) <= 1200),
  website_url text NOT NULL DEFAULT '' CHECK (char_length(website_url) <= 500),
  deck_url text NOT NULL DEFAULT '' CHECK (char_length(deck_url) <= 500),
  status text NOT NULL DEFAULT 'seeking' CHECK (status IN ('seeking', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.funding_projects TO anon, authenticated;
GRANT UPDATE (tagline, description, category, stage, funding_goal_usd, equity_offered, traction, website_url, deck_url, status, updated_at) ON public.funding_projects TO authenticated;
GRANT ALL ON public.funding_projects TO service_role;
ALTER TABLE public.funding_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read active funding projects" ON public.funding_projects FOR SELECT TO anon USING (status = 'seeking');
CREATE POLICY "Members read active or own funding projects" ON public.funding_projects FOR SELECT TO authenticated USING (status = 'seeking' OR founder_id = (select auth.uid()));
CREATE POLICY "Founders edit their funding projects" ON public.funding_projects FOR UPDATE TO authenticated USING (founder_id = (select auth.uid())) WITH CHECK (founder_id = (select auth.uid()));
CREATE INDEX funding_projects_founder_created_idx ON public.funding_projects (founder_id, created_at DESC);
CREATE INDEX funding_projects_status_created_idx ON public.funding_projects (status, created_at DESC);

CREATE TABLE public.investor_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  firm_name text NOT NULL DEFAULT '' CHECK (char_length(firm_name) <= 120),
  investor_type text NOT NULL DEFAULT 'angel' CHECK (investor_type IN ('angel', 'vc', 'syndicate', 'corporate', 'individual')),
  ticket_min_usd integer NOT NULL DEFAULT 1000 CHECK (ticket_min_usd >= 0),
  ticket_max_usd integer NOT NULL DEFAULT 25000 CHECK (ticket_max_usd >= ticket_min_usd),
  focus_areas text[] NOT NULL DEFAULT '{}',
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 1200),
  linkedin_url text NOT NULL DEFAULT '' CHECK (char_length(linkedin_url) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.investor_profiles TO authenticated;
GRANT ALL ON public.investor_profiles TO service_role;
ALTER TABLE public.investor_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Investors read their own profile" ON public.investor_profiles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Investors create their own profile" ON public.investor_profiles FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Investors update their own profile" ON public.investor_profiles FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.funding_saved (
  listing_id uuid NOT NULL REFERENCES public.funding_projects(id) ON DELETE CASCADE,
  investor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listing_id, investor_id)
);
GRANT SELECT, INSERT, DELETE ON public.funding_saved TO authenticated;
GRANT ALL ON public.funding_saved TO service_role;
ALTER TABLE public.funding_saved ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their saved funding projects" ON public.funding_saved FOR SELECT TO authenticated USING (investor_id = (select auth.uid()));
CREATE POLICY "Members save funding projects" ON public.funding_saved FOR INSERT TO authenticated WITH CHECK (investor_id = (select auth.uid()));
CREATE POLICY "Members remove saved funding projects" ON public.funding_saved FOR DELETE TO authenticated USING (investor_id = (select auth.uid()));
CREATE INDEX funding_saved_investor_created_idx ON public.funding_saved (investor_id, created_at DESC);

CREATE TABLE public.funding_interests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.funding_projects(id) ON DELETE CASCADE,
  investor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  founder_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_email text NOT NULL CHECK (char_length(contact_email) BETWEEN 3 AND 320),
  proposed_amount_usd integer CHECK (proposed_amount_usd IS NULL OR proposed_amount_usd > 0),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 40 AND 2000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, investor_id)
);
GRANT SELECT ON public.funding_interests TO authenticated;
GRANT UPDATE (status) ON public.funding_interests TO authenticated;
GRANT ALL ON public.funding_interests TO service_role;
ALTER TABLE public.funding_interests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read funding introductions" ON public.funding_interests FOR SELECT TO authenticated USING ((select auth.uid()) IN (investor_id, founder_id));
CREATE POLICY "Founders review funding introductions" ON public.funding_interests FOR UPDATE TO authenticated USING (founder_id = (select auth.uid())) WITH CHECK (founder_id = (select auth.uid()));
CREATE INDEX funding_interests_investor_created_idx ON public.funding_interests (investor_id, created_at DESC);
CREATE INDEX funding_interests_founder_created_idx ON public.funding_interests (founder_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.submit_funding_project(
  p_project_id text,
  p_tagline text,
  p_description text,
  p_category text,
  p_stage text,
  p_funding_goal_usd integer,
  p_equity_offered numeric,
  p_traction text DEFAULT '',
  p_website_url text DEFAULT '',
  p_deck_url text DEFAULT ''
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  result_id uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in to list a project'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.projects WHERE id = p_project_id AND owner_id = me AND visibility = 'public') THEN
    RAISE EXCEPTION 'Choose a public project that you own';
  END IF;
  IF char_length(btrim(p_tagline)) NOT BETWEEN 5 AND 160 THEN RAISE EXCEPTION 'Tagline must be between 5 and 160 characters'; END IF;
  IF char_length(btrim(p_description)) NOT BETWEEN 40 AND 2500 THEN RAISE EXCEPTION 'Description must be between 40 and 2500 characters'; END IF;
  IF p_category NOT IN ('ai', 'saas', 'fintech', 'health', 'education', 'commerce', 'developer_tools', 'consumer', 'other') THEN RAISE EXCEPTION 'Invalid category'; END IF;
  IF p_stage NOT IN ('idea', 'mvp', 'launched', 'growth') THEN RAISE EXCEPTION 'Invalid stage'; END IF;
  IF p_funding_goal_usd NOT BETWEEN 1000 AND 100000000 THEN RAISE EXCEPTION 'Funding goal must be between $1,000 and $100,000,000'; END IF;
  IF p_equity_offered <= 0 OR p_equity_offered > 100 THEN RAISE EXCEPTION 'Equity must be greater than 0 and at most 100'; END IF;
  IF char_length(COALESCE(p_traction, '')) > 1200 THEN RAISE EXCEPTION 'Traction is too long'; END IF;
  IF p_website_url <> '' AND p_website_url !~ '^https://' THEN RAISE EXCEPTION 'Website must use https://'; END IF;
  IF p_deck_url <> '' AND p_deck_url !~ '^https://' THEN RAISE EXCEPTION 'Deck link must use https://'; END IF;

  INSERT INTO public.funding_projects (
    project_id, founder_id, tagline, description, category, stage,
    funding_goal_usd, equity_offered, traction, website_url, deck_url
  ) VALUES (
    p_project_id, me, btrim(p_tagline), btrim(p_description), p_category, p_stage,
    p_funding_goal_usd, p_equity_offered, btrim(COALESCE(p_traction, '')),
    btrim(COALESCE(p_website_url, '')), btrim(COALESCE(p_deck_url, ''))
  )
  ON CONFLICT (project_id) DO UPDATE SET
    tagline = EXCLUDED.tagline, description = EXCLUDED.description,
    category = EXCLUDED.category, stage = EXCLUDED.stage,
    funding_goal_usd = EXCLUDED.funding_goal_usd, equity_offered = EXCLUDED.equity_offered,
    traction = EXCLUDED.traction, website_url = EXCLUDED.website_url,
    deck_url = EXCLUDED.deck_url, status = 'seeking', updated_at = now()
  WHERE public.funding_projects.founder_id = me
  RETURNING id INTO result_id;

  IF result_id IS NULL THEN RAISE EXCEPTION 'This project is already listed by another account'; END IF;
  RETURN result_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_funding_project(text, text, text, text, text, integer, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_funding_project(text, text, text, text, text, integer, numeric, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_funding_projects(
  p_search text DEFAULT '',
  p_category text DEFAULT '',
  p_stage text DEFAULT ''
) RETURNS TABLE (
  id uuid, project_id text, founder_id uuid, title text, tagline text, description text,
  category text, stage text, funding_goal_usd integer, equity_offered numeric,
  traction text, website_url text, deck_url text, created_at timestamptz,
  founder_name text, founder_username text, founder_photo_url text,
  is_priority boolean, is_daily_pick boolean, is_discovery boolean,
  saved boolean, already_contacted boolean, interest_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
WITH eligible AS (
  SELECT f.*,
    EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.user_id = f.founder_id AND (s.expires_at IS NULL OR s.expires_at > now())
    ) AS paid
  FROM public.funding_projects f
  WHERE f.status = 'seeking'
),
free_pick AS (
  SELECT e.id
  FROM eligible e
  WHERE NOT e.paid
  ORDER BY md5(e.id::text || ':' || to_char((now() AT TIME ZONE 'utc')::date, 'YYYY-MM-DD')), e.id
  LIMIT 1
),
visible AS (
  SELECT e.*,
    (e.id = (SELECT free_pick.id FROM free_pick)) AS daily_pick,
    EXISTS (
      SELECT 1 FROM public.funding_saved fs
      WHERE fs.listing_id = e.id AND fs.investor_id = auth.uid()
    ) AS is_saved
  FROM eligible e
  WHERE e.paid
    OR e.id = (SELECT free_pick.id FROM free_pick)
    OR EXISTS (
      SELECT 1 FROM public.funding_saved fs
      WHERE fs.listing_id = e.id AND fs.investor_id = auth.uid()
    )
)
SELECT
  v.id, v.project_id, v.founder_id, pr.name, v.tagline, v.description,
  v.category, v.stage, v.funding_goal_usd, v.equity_offered,
  v.traction, v.website_url, v.deck_url, v.created_at,
  NULLIF(p.display_name, ''), p.username, p.photo_url,
  v.paid, v.daily_pick, (v.paid OR v.daily_pick),
  v.is_saved,
  EXISTS (
    SELECT 1 FROM public.funding_interests fi
    WHERE fi.listing_id = v.id AND fi.investor_id = auth.uid()
  ),
  (SELECT count(*) FROM public.funding_interests fi WHERE fi.listing_id = v.id)
FROM visible v
JOIN public.projects pr ON pr.id = v.project_id AND pr.visibility = 'public'
JOIN public.profiles p ON p.id = v.founder_id
WHERE (p_category = '' OR v.category = p_category)
  AND (p_stage = '' OR v.stage = p_stage)
  AND (
    btrim(p_search) = '' OR
    lower(pr.name || ' ' || v.tagline || ' ' || v.description || ' ' || p.display_name) LIKE '%' || lower(btrim(p_search)) || '%'
  )
ORDER BY v.paid DESC, v.daily_pick DESC, v.created_at DESC
LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.list_funding_projects(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_funding_projects(text, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.send_funding_interest(
  p_listing_id uuid,
  p_contact_email text,
  p_proposed_amount_usd integer,
  p_message text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  listing record;
  conversation uuid;
  intro text;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in to contact a founder'; END IF;
  SELECT f.id, f.founder_id, pr.name INTO listing
  FROM public.funding_projects f JOIN public.projects pr ON pr.id = f.project_id
  WHERE f.id = p_listing_id AND f.status = 'seeking' AND pr.visibility = 'public';
  IF listing.id IS NULL THEN RAISE EXCEPTION 'This funding opportunity is unavailable'; END IF;
  IF listing.founder_id = me THEN RAISE EXCEPTION 'You cannot send an introduction to your own project'; END IF;
  IF char_length(btrim(p_message)) NOT BETWEEN 40 AND 2000 THEN RAISE EXCEPTION 'Write an introduction between 40 and 2000 characters'; END IF;
  IF btrim(p_contact_email) !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN RAISE EXCEPTION 'Enter a valid contact email'; END IF;
  IF p_proposed_amount_usd IS NOT NULL AND p_proposed_amount_usd <= 0 THEN RAISE EXCEPTION 'Proposed amount must be positive'; END IF;

  INSERT INTO public.funding_interests (listing_id, investor_id, founder_id, contact_email, proposed_amount_usd, message)
  VALUES (p_listing_id, me, listing.founder_id, btrim(p_contact_email), p_proposed_amount_usd, btrim(p_message));

  conversation := public.start_dm_conversation(listing.founder_id);
  intro := 'Investment introduction: ' || listing.name || E'\n\n' || btrim(p_message) ||
    E'\n\nContact: ' || btrim(p_contact_email) ||
    CASE WHEN p_proposed_amount_usd IS NOT NULL THEN E'\nIndicative amount: $' || to_char(p_proposed_amount_usd, 'FM999,999,999,999') ELSE '' END;
  INSERT INTO public.dm_messages (conversation_id, sender_id, recipient_id, body)
  VALUES (conversation, me, listing.founder_id, intro);
  RETURN conversation;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'You already sent an introduction for this project. Continue it in Messages.';
END;
$$;
REVOKE ALL ON FUNCTION public.send_funding_interest(uuid, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_funding_interest(uuid, text, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_funding_interests()
RETURNS TABLE (
  id uuid, listing_id uuid, project_id text, project_title text,
  investor_id uuid, investor_name text, investor_username text, investor_photo_url text,
  contact_email text, proposed_amount_usd integer, message text,
  status text, created_at timestamptz, direction text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.listing_id, f.project_id, pr.name,
    i.investor_id, p.display_name, p.username, p.photo_url,
    i.contact_email, i.proposed_amount_usd, i.message,
    i.status, i.created_at,
    CASE WHEN i.investor_id = auth.uid() THEN 'sent' ELSE 'received' END
  FROM public.funding_interests i
  JOIN public.funding_projects f ON f.id = i.listing_id
  JOIN public.projects pr ON pr.id = f.project_id
  JOIN public.profiles p ON p.id = i.investor_id
  WHERE auth.uid() IN (i.investor_id, i.founder_id)
  ORDER BY i.created_at DESC
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.list_funding_interests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_funding_interests() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_funding_projects(
  p_search text DEFAULT '',
  p_category text DEFAULT '',
  p_stage text DEFAULT ''
) RETURNS TABLE (
  id uuid, project_id text, founder_id uuid, title text, tagline text, description text,
  category text, stage text, funding_goal_usd integer, equity_offered numeric,
  traction text, website_url text, deck_url text, created_at timestamptz,
  founder_name text, founder_username text, founder_photo_url text,
  is_priority boolean, is_daily_pick boolean, is_discovery boolean,
  saved boolean, already_contacted boolean, interest_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
WITH eligible AS (
  SELECT f.*,
    EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.user_id = f.founder_id
        AND s.plan IN ('starter', 'pro', 'enterprise')
        AND (s.expires_at IS NULL OR s.expires_at > now())
    ) AS paid
  FROM public.funding_projects f
  WHERE f.status = 'seeking'
),
free_pick AS (
  SELECT e.id
  FROM eligible e
  WHERE NOT e.paid
  ORDER BY md5(e.id::text || ':' || to_char((now() AT TIME ZONE 'utc')::date, 'YYYY-MM-DD')), e.id
  LIMIT 1
),
visible AS (
  SELECT e.*,
    (e.id = (SELECT free_pick.id FROM free_pick)) AS daily_pick,
    EXISTS (
      SELECT 1 FROM public.funding_saved fs
      WHERE fs.listing_id = e.id AND fs.investor_id = auth.uid()
    ) AS is_saved
  FROM eligible e
  WHERE e.paid
    OR e.id = (SELECT free_pick.id FROM free_pick)
    OR EXISTS (
      SELECT 1 FROM public.funding_saved fs
      WHERE fs.listing_id = e.id AND fs.investor_id = auth.uid()
    )
)
SELECT
  v.id, v.project_id, v.founder_id, pr.name, v.tagline, v.description,
  v.category, v.stage, v.funding_goal_usd, v.equity_offered,
  v.traction, v.website_url, v.deck_url, v.created_at,
  NULLIF(p.display_name, ''), p.username, p.photo_url,
  v.paid, v.daily_pick, (v.paid OR v.daily_pick),
  v.is_saved,
  EXISTS (
    SELECT 1 FROM public.funding_interests fi
    WHERE fi.listing_id = v.id AND fi.investor_id = auth.uid()
  ),
  (SELECT count(*) FROM public.funding_interests fi WHERE fi.listing_id = v.id)
FROM visible v
JOIN public.projects pr ON pr.id = v.project_id AND pr.visibility = 'public'
JOIN public.profiles p ON p.id = v.founder_id
WHERE (p_category = '' OR v.category = p_category)
  AND (p_stage = '' OR v.stage = p_stage)
  AND (
    btrim(p_search) = '' OR
    lower(pr.name || ' ' || v.tagline || ' ' || v.description || ' ' || p.display_name) LIKE '%' || lower(btrim(p_search)) || '%'
  )
ORDER BY v.paid DESC, v.daily_pick DESC, v.created_at DESC
LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.list_funding_projects(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_funding_projects(text, text, text) TO anon, authenticated, service_role;