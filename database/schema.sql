-- =============================================
-- RUN THIS ENTIRE FILE IN SUPABASE SQL EDITOR
-- Dashboard -> SQL Editor -> New Query -> Paste -> Run
-- =============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── PROFILES (auto-created on signup via trigger) ──────────
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  auth_provider TEXT DEFAULT 'email',
  github_username TEXT,
  github_token TEXT,
  subscription_plan TEXT DEFAULT 'free',
  subscription_expires_at TIMESTAMP,
  tokens_used_this_month INTEGER DEFAULT 0,
  token_reset_date DATE DEFAULT CURRENT_DATE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ── PLANS ──────────────────────────────────────────────────
CREATE TABLE public.plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_inr INTEGER NOT NULL,
  tokens_per_month INTEGER NOT NULL,
  models_allowed TEXT[] NOT NULL,
  max_projects INTEGER DEFAULT 1,
  history_days INTEGER DEFAULT 7,
  github_sync BOOLEAN DEFAULT FALSE,
  features JSONB DEFAULT '[]'
);

INSERT INTO public.plans VALUES
  ('free',  'Free',  0,    50000,
   ARRAY['claude-haiku-4-5-20251001'],
   1, 7, FALSE,
   '["50K tokens/month","1 Project","7 day history"]'),
  ('basic', 'Basic', 299,  500000,
   ARRAY['claude-haiku-4-5-20251001','claude-sonnet-4-6'],
   5, 30, TRUE,
   '["500K tokens/month","5 Projects","30 day history","GitHub Sync"]'),
  ('pro',   'Pro',   799,  2000000,
   ARRAY['claude-haiku-4-5-20251001','claude-sonnet-4-6','claude-opus-4-6'],
   20, 90, TRUE,
   '["2M tokens/month","20 Projects","90 day history","All Models"]'),
  ('elite', 'Elite', 1999, 10000000,
   ARRAY['claude-haiku-4-5-20251001','claude-sonnet-4-6','claude-opus-4-6'],
   999, 9999, TRUE,
   '["10M tokens/month","Unlimited Projects","Unlimited history","Priority Support"]');

-- ── PROJECTS ───────────────────────────────────────────────
CREATE TABLE public.projects (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  github_repo_url TEXT,
  github_branch TEXT DEFAULT 'main',
  system_prompt TEXT DEFAULT 'You are a helpful AI assistant.',
  model TEXT DEFAULT 'claude-haiku-4-5-20251001',
  is_archived BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ── CHAT SESSIONS ──────────────────────────────────────────
CREATE TABLE public.chat_sessions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  title TEXT DEFAULT 'New Chat',
  model TEXT NOT NULL,
  message_count INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ── MESSAGES ───────────────────────────────────────────────
CREATE TABLE public.messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  session_id UUID REFERENCES public.chat_sessions(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  tokens_used INTEGER DEFAULT 0,
  model TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ── PAYMENTS ───────────────────────────────────────────────
CREATE TABLE public.payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  payu_txn_id TEXT UNIQUE,
  payu_mihpayid TEXT,
  amount INTEGER NOT NULL,
  plan_id TEXT REFERENCES public.plans(id),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','success','failed','refunded')),
  payment_data JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ── API USAGE LOG ──────────────────────────────────────────
CREATE TABLE public.api_usage_log (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  session_id UUID REFERENCES public.chat_sessions(id) ON DELETE SET NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  cost_usd REAL DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ── TRIGGER: Auto-create profile on signup ─────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, avatar_url, auth_provider)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email,'@',1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture'
    ),
    COALESCE(NEW.app_metadata->>'provider','email')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ── RPC: Increment tokens used ─────────────────────────────
CREATE OR REPLACE FUNCTION public.increment_tokens_used(user_id UUID, amount INTEGER)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET tokens_used_this_month = tokens_used_this_month + amount
  WHERE id = user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── ROW LEVEL SECURITY ─────────────────────────────────────
ALTER TABLE public.profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_usage_log  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans          ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own profile"   ON public.profiles      FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Edit profile"  ON public.profiles      FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Own projects"  ON public.projects      FOR ALL    USING (auth.uid() = user_id);
CREATE POLICY "Own sessions"  ON public.chat_sessions FOR ALL    USING (auth.uid() = user_id);
CREATE POLICY "Own messages"  ON public.messages      FOR ALL    USING (auth.uid() = user_id);
CREATE POLICY "Own payments"  ON public.payments      FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Public plans"  ON public.plans         FOR SELECT USING (true);

-- ── INDEXES ────────────────────────────────────────────────
CREATE INDEX idx_projects_user    ON public.projects(user_id);
CREATE INDEX idx_sessions_user    ON public.chat_sessions(user_id);
CREATE INDEX idx_messages_session ON public.messages(session_id);
CREATE INDEX idx_usage_user       ON public.api_usage_log(user_id);
CREATE INDEX idx_usage_date       ON public.api_usage_log(created_at);
CREATE INDEX idx_payments_user    ON public.payments(user_id);
