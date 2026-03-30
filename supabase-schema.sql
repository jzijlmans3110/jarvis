-- ═══════════════════════════════════════════════════════════════
--  J.A.R.V.I.S. v2.0 — Supabase Schema
--  Voer uit in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════════

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── TASKS ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     TEXT NOT NULL DEFAULT 'default',
  text        TEXT NOT NULL,
  done        BOOLEAN DEFAULT false,
  priority    TEXT DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
  project     TEXT DEFAULT '',
  due_date    DATE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_tasks_user ON tasks(user_id);
CREATE INDEX idx_tasks_done ON tasks(done);

-- ── EVENTS ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         TEXT NOT NULL DEFAULT 'default',
  title           TEXT NOT NULL,
  date            DATE NOT NULL,
  start_time      TIME DEFAULT '09:00',
  end_time        TIME DEFAULT '10:00',
  location        TEXT DEFAULT '',
  description     TEXT DEFAULT '',
  type            TEXT DEFAULT 'work' CHECK (type IN ('work','personal','important','deadline')),
  source          TEXT DEFAULT 'jarvis',
  google_event_id TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_events_user ON events(user_id);
CREATE INDEX idx_events_date ON events(date);

-- ── CHAT HISTORY ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_history (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           TEXT NOT NULL DEFAULT 'default',
  user_message      TEXT NOT NULL,
  assistant_message TEXT NOT NULL,
  model             TEXT DEFAULT 'claude-opus-4-5',
  created_at        TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_chat_user ON chat_history(user_id);

-- ── GENERATED CODE ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS generated_code (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     TEXT DEFAULT 'default',
  type        TEXT NOT NULL CHECK (type IN ('website','script','component','workflow_code')),
  name        TEXT NOT NULL,
  description TEXT DEFAULT '',
  tech        TEXT DEFAULT 'html',
  code        TEXT NOT NULL,
  version     INTEGER DEFAULT 1,
  tags        TEXT[] DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_code_user ON generated_code(user_id);
CREATE INDEX idx_code_type ON generated_code(type);

-- ── USER SETTINGS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
  user_id    TEXT PRIMARY KEY,
  settings   JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── WORKFLOW RUNS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS workflow_runs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     TEXT DEFAULT 'default',
  workflow_id TEXT,
  name        TEXT,
  status      TEXT DEFAULT 'success' CHECK (status IN ('success','failed','pending')),
  payload     JSONB DEFAULT '{}',
  result      JSONB DEFAULT '{}',
  executed_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_runs_user ON workflow_runs(user_id);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────
ALTER TABLE tasks          ENABLE ROW LEVEL SECURITY;
ALTER TABLE events         ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_history   ENABLE ROW LEVEL SECURITY;
ALTER TABLE generated_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_runs  ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS (jouw backend gebruikt service key)
-- Voeg hier user-level policies toe als je Supabase Auth wilt gebruiken

-- ── HEALTH CHECK ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS health_check (id INTEGER PRIMARY KEY DEFAULT 1);
INSERT INTO health_check VALUES (1) ON CONFLICT DO NOTHING;
