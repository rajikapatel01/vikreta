-- DealerGuru — WhatsApp + ElevenLabs call + MCQ test schema (additive)
-- Run AFTER 001_initial_schema.sql. Safe to re-run (uses IF NOT EXISTS where possible).
--
-- Defaults for this product:
--   MCQ per test = 5, pass mark = 60% (3/5), MCQ format = WhatsApp list (4 options), language = Hindi/Hinglish.

-- ============================================
-- DEALERS: WhatsApp opt-in + WhatsApp identity
-- ============================================
ALTER TABLE dealers ADD COLUMN IF NOT EXISTS whatsapp_opt_in BOOLEAN DEFAULT false;
ALTER TABLE dealers ADD COLUMN IF NOT EXISTS whatsapp_opt_in_at TIMESTAMPTZ;
ALTER TABLE dealers ADD COLUMN IF NOT EXISTS whatsapp_id TEXT; -- E.164 wa id, e.g. 919812345678

-- ============================================
-- DEALER ASSIGNMENTS: per-channel state tracking
-- (kept separate from the existing `status` enum so the call leg and test leg track independently)
-- ============================================
ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS invite_sent_at TIMESTAMPTZ;
ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS call_status TEXT
  DEFAULT 'not_started'
  CHECK (call_status IN ('not_started', 'queued', 'ringing', 'in_progress', 'completed', 'failed', 'no_answer'));
ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS test_status TEXT
  DEFAULT 'not_started'
  CHECK (test_status IN ('not_started', 'sent', 'in_progress', 'completed', 'expired'));
ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS test_score INTEGER; -- 0-100

-- ============================================
-- MCQ TESTS (one set of questions per training module)
-- questions JSONB shape:
--   [{ "prompt": "...", "options": ["A","B","C","D"], "correct_index": 2, "topic": "Pricing" }, ...]
-- ============================================
CREATE TABLE IF NOT EXISTS mcq_tests (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  module_id UUID REFERENCES training_modules(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  language TEXT DEFAULT 'hi',
  questions JSONB NOT NULL DEFAULT '[]',
  total_questions INTEGER NOT NULL DEFAULT 5,
  pass_mark INTEGER NOT NULL DEFAULT 60, -- percentage
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- MCQ RESPONSES (one row per answered question, per dealer assignment)
-- ============================================
CREATE TABLE IF NOT EXISTS mcq_responses (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  assignment_id UUID REFERENCES dealer_assignments(id) ON DELETE CASCADE NOT NULL,
  test_id UUID REFERENCES mcq_tests(id) ON DELETE CASCADE NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  question_index INTEGER NOT NULL,
  selected_index INTEGER,
  is_correct BOOLEAN,
  answered_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(assignment_id, question_index)
);

-- ============================================
-- CALLS (ElevenLabs voice training call via Twilio)
-- ============================================
CREATE TABLE IF NOT EXISTS calls (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  assignment_id UUID REFERENCES dealer_assignments(id) ON DELETE CASCADE NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  provider TEXT DEFAULT 'elevenlabs',
  provider_call_id TEXT,              -- ElevenLabs conversation id / Twilio call sid
  status TEXT DEFAULT 'queued'
    CHECK (status IN ('queued', 'ringing', 'in_progress', 'completed', 'failed', 'no_answer')),
  duration_s INTEGER,
  transcript JSONB,                   -- full conversation transcript from post-call webhook
  recording_url TEXT,
  language_used TEXT DEFAULT 'hi',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- ============================================
-- WHATSAPP MESSAGES (audit log of every inbound/outbound WA message)
-- ============================================
CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  dealer_id UUID REFERENCES dealers(id),
  assignment_id UUID REFERENCES dealer_assignments(id) ON DELETE SET NULL,
  company_id UUID REFERENCES companies(id),
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  wa_message_id TEXT,                 -- Meta message id (wamid...)
  type TEXT,                          -- text | document | interactive | template | button_reply
  payload JSONB,                      -- raw message body we sent / received
  status TEXT,                        -- sent | delivered | read | failed (from status webhooks)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_mcq_tests_module ON mcq_tests(module_id);
CREATE INDEX IF NOT EXISTS idx_mcq_responses_assignment ON mcq_responses(assignment_id);
CREATE INDEX IF NOT EXISTS idx_calls_assignment ON calls(assignment_id);
CREATE INDEX IF NOT EXISTS idx_calls_provider_call_id ON calls(provider_call_id);
CREATE INDEX IF NOT EXISTS idx_wa_messages_dealer ON whatsapp_messages(dealer_id);
CREATE INDEX IF NOT EXISTS idx_wa_messages_wamid ON whatsapp_messages(wa_message_id);
CREATE INDEX IF NOT EXISTS idx_dealers_whatsapp_id ON dealers(whatsapp_id);

-- ============================================
-- RLS (company-scoped for managers; service_role bypasses RLS for webhook writes)
-- ============================================
ALTER TABLE mcq_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcq_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company can access own mcq_tests" ON mcq_tests
  FOR ALL USING (company_id IN (SELECT company_id FROM managers WHERE id = auth.uid()));

CREATE POLICY "Company can access own mcq_responses" ON mcq_responses
  FOR ALL USING (company_id IN (SELECT company_id FROM managers WHERE id = auth.uid()));

CREATE POLICY "Company can access own calls" ON calls
  FOR ALL USING (company_id IN (SELECT company_id FROM managers WHERE id = auth.uid()));

CREATE POLICY "Company can access own whatsapp_messages" ON whatsapp_messages
  FOR ALL USING (company_id IN (SELECT company_id FROM managers WHERE id = auth.uid()));
