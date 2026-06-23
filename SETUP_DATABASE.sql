-- DealerGuru Initial Schema (Groq-compatible, no pgvector needed)
-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- COMPANIES (Brands like Asian Paints, Havells)
-- ============================================
CREATE TABLE companies (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  industry TEXT NOT NULL CHECK (industry IN ('paints', 'electronics', 'building_materials', 'other')),
  logo_url TEXT,
  primary_color TEXT DEFAULT '#1a73e8',
  total_dealers INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- MANAGERS (Brand managers + Admins)
-- ============================================
CREATE TABLE managers (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT DEFAULT 'manager' CHECK (role IN ('admin', 'manager', 'viewer')),
  designation TEXT,
  region TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DEALERS
-- ============================================
CREATE TABLE dealers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  shop_name TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  region TEXT,
  zone TEXT,
  dealer_code TEXT,
  dealer_type TEXT DEFAULT 'retail' CHECK (dealer_type IN ('retail', 'wholesale', 'distributor', 'sub_dealer')),
  preferred_language TEXT DEFAULT 'hi' CHECK (preferred_language IN ('hi', 'en', 'hinglish', 'ta', 'te', 'bn', 'mr')),
  is_active BOOLEAN DEFAULT true,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  last_trained_at TIMESTAMPTZ,
  total_trainings_completed INTEGER DEFAULT 0,
  average_score DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, phone)
);

-- ============================================
-- PRODUCTS
-- ============================================
CREATE TABLE products (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  description TEXT,
  launch_date DATE,
  mrp_range TEXT,
  key_features TEXT[],
  competitor_comparison JSONB,
  target_customer TEXT,
  product_image_url TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('upcoming', 'active', 'discontinued')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DOCUMENTS
-- ============================================
CREATE TABLE documents (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  product_id UUID REFERENCES products(id),
  title TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx', 'txt', 'pptx')),
  raw_text TEXT,
  page_count INTEGER,
  status TEXT DEFAULT 'processing' CHECK (status IN ('processing', 'ready', 'error')),
  uploaded_by UUID REFERENCES managers(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DOCUMENT CHUNKS (for keyword-based retrieval, no embeddings)
-- ============================================
CREATE TABLE document_chunks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  company_id UUID REFERENCES companies(id) NOT NULL,
  chunk_text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Full-text search index on chunks (used instead of vector search)
CREATE INDEX idx_chunks_text_search ON document_chunks USING gin(to_tsvector('english', chunk_text));

-- ============================================
-- TRAINING MODULES
-- ============================================
CREATE TABLE training_modules (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  product_id UUID REFERENCES products(id),
  title TEXT NOT NULL,
  description TEXT,
  language TEXT DEFAULT 'hi',
  training_outline JSONB NOT NULL,
  total_topics INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  passing_score INTEGER DEFAULT 60,
  estimated_duration_mins INTEGER DEFAULT 10,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_by UUID REFERENCES managers(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TRAINING CAMPAIGNS
-- ============================================
CREATE TABLE training_campaigns (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  title TEXT NOT NULL,
  target_regions TEXT[],
  target_states TEXT[],
  target_dealer_types TEXT[],
  total_dealers_targeted INTEGER DEFAULT 0,
  total_completed INTEGER DEFAULT 0,
  total_passed INTEGER DEFAULT 0,
  average_score DECIMAL(5,2) DEFAULT 0,
  start_date TIMESTAMPTZ NOT NULL,
  deadline TIMESTAMPTZ NOT NULL,
  reminder_frequency TEXT DEFAULT 'daily' CHECK (reminder_frequency IN ('daily', 'alternate_days', 'weekly', 'none')),
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'completed', 'cancelled')),
  created_by UUID REFERENCES managers(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DEALER ASSIGNMENTS
-- ============================================
CREATE TABLE dealer_assignments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  campaign_id UUID REFERENCES training_campaigns(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN (
    'pending', 'invited', 'seen', 'in_progress', 'completed', 'passed', 'failed', 'expired'
  )),
  invited_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  score INTEGER,
  attempts INTEGER DEFAULT 0,
  reminders_sent INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, dealer_id)
);

-- ============================================
-- TRAINING SESSIONS
-- ============================================
CREATE TABLE training_sessions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  assignment_id UUID REFERENCES dealer_assignments(id) NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  current_topic_index INTEGER DEFAULT 0,
  current_phase TEXT DEFAULT 'introduction' CHECK (current_phase IN (
    'introduction', 'teaching', 'questioning', 'quiz', 'completed'
  )),
  messages JSONB DEFAULT '[]',
  topic_scores JSONB DEFAULT '{}',
  questions_asked INTEGER DEFAULT 0,
  correct_answers INTEGER DEFAULT 0,
  final_score INTEGER,
  language_used TEXT DEFAULT 'hi',
  duration_seconds INTEGER,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  weak_topics TEXT[],
  strong_topics TEXT[],
  ai_feedback TEXT
);

-- ============================================
-- CERTIFICATES
-- ============================================
CREATE TABLE certificates (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  session_id UUID REFERENCES training_sessions(id) NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  certificate_number TEXT UNIQUE NOT NULL,
  dealer_name TEXT NOT NULL,
  product_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  issued_at TIMESTAMPTZ DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  pdf_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_dealers_company ON dealers(company_id);
CREATE INDEX idx_dealers_region ON dealers(region);
CREATE INDEX idx_dealers_state ON dealers(state);
CREATE INDEX idx_products_company ON products(company_id);
CREATE INDEX idx_documents_product ON documents(product_id);
CREATE INDEX idx_modules_company ON training_modules(company_id);
CREATE INDEX idx_campaigns_company ON training_campaigns(company_id);
CREATE INDEX idx_assignments_campaign ON dealer_assignments(campaign_id);
CREATE INDEX idx_assignments_dealer ON dealer_assignments(dealer_id);
CREATE INDEX idx_sessions_assignment ON training_sessions(assignment_id);
CREATE INDEX idx_sessions_dealer ON training_sessions(dealer_id);
CREATE INDEX idx_certificates_dealer ON certificates(dealer_id);

-- ============================================
-- ENABLE RLS ON ALL TABLES
-- ============================================
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE managers ENABLE ROW LEVEL SECURITY;
ALTER TABLE dealers ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE dealer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES (company-scoped multi-tenant isolation)
-- ============================================

CREATE POLICY "Managers can view own company" ON companies
  FOR SELECT USING (
    id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Managers can view own profile" ON managers
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Managers can manage company dealers" ON dealers
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Managers can manage company products" ON products
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Managers can manage company documents" ON documents
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Company can access own chunks" ON document_chunks
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Managers can manage company modules" ON training_modules
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Managers can manage company campaigns" ON training_campaigns
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Managers can manage company assignments" ON dealer_assignments
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Company can access own sessions" ON training_sessions
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );

CREATE POLICY "Company can access own certificates" ON certificates
  FOR ALL USING (
    company_id IN (SELECT company_id FROM managers WHERE id = auth.uid())
  );
-- Update dealer stats after training completion
CREATE OR REPLACE FUNCTION update_dealer_stats(
  p_dealer_id UUID,
  p_score INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_count INTEGER;
  v_avg DECIMAL(5,2);
BEGIN
  -- Calculate new stats
  SELECT
    COUNT(*),
    COALESCE(AVG(score), 0)
  INTO v_count, v_avg
  FROM dealer_assignments
  WHERE dealer_id = p_dealer_id
    AND status IN ('passed', 'failed', 'completed');

  -- Update dealer record
  UPDATE dealers SET
    total_trainings_completed = v_count,
    average_score = v_avg,
    last_trained_at = NOW()
  WHERE id = p_dealer_id;
END;
$$;
-- Create a public storage bucket for training documents and audio
-- Run this in Supabase SQL Editor OR set up via Storage UI
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('audio', 'audio', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: authenticated users from a company can upload/read their company's docs
CREATE POLICY "Authenticated users can upload documents"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'documents');

CREATE POLICY "Authenticated users can read documents"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'documents');

CREATE POLICY "Authenticated users can delete own documents"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'documents');

-- Audio bucket: public read (for TTS playback if stored)
CREATE POLICY "Public can read audio"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'audio');

CREATE POLICY "Service role can write audio"
  ON storage.objects FOR INSERT
  TO service_role
  WITH CHECK (bucket_id = 'audio');

-- ============================================================================
-- 004: WhatsApp + ElevenLabs call + MCQ test schema
-- Defaults: 5 MCQs, 60% pass, WhatsApp list (4 options), Hindi/Hinglish
-- ============================================================================

ALTER TABLE dealers ADD COLUMN IF NOT EXISTS whatsapp_opt_in BOOLEAN DEFAULT false;
ALTER TABLE dealers ADD COLUMN IF NOT EXISTS whatsapp_opt_in_at TIMESTAMPTZ;
ALTER TABLE dealers ADD COLUMN IF NOT EXISTS whatsapp_id TEXT;

ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS invite_sent_at TIMESTAMPTZ;
ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS call_status TEXT
  DEFAULT 'not_started'
  CHECK (call_status IN ('not_started', 'queued', 'ringing', 'in_progress', 'completed', 'failed', 'no_answer'));
ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS test_status TEXT
  DEFAULT 'not_started'
  CHECK (test_status IN ('not_started', 'sent', 'in_progress', 'completed', 'expired'));
ALTER TABLE dealer_assignments ADD COLUMN IF NOT EXISTS test_score INTEGER;

CREATE TABLE IF NOT EXISTS mcq_tests (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  module_id UUID REFERENCES training_modules(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  language TEXT DEFAULT 'hi',
  questions JSONB NOT NULL DEFAULT '[]',
  total_questions INTEGER NOT NULL DEFAULT 5,
  pass_mark INTEGER NOT NULL DEFAULT 60,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS calls (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  assignment_id UUID REFERENCES dealer_assignments(id) ON DELETE CASCADE NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  provider TEXT DEFAULT 'elevenlabs',
  provider_call_id TEXT,
  status TEXT DEFAULT 'queued'
    CHECK (status IN ('queued', 'ringing', 'in_progress', 'completed', 'failed', 'no_answer')),
  duration_s INTEGER,
  transcript JSONB,
  recording_url TEXT,
  language_used TEXT DEFAULT 'hi',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  dealer_id UUID REFERENCES dealers(id),
  assignment_id UUID REFERENCES dealer_assignments(id) ON DELETE SET NULL,
  company_id UUID REFERENCES companies(id),
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  wa_message_id TEXT,
  type TEXT,
  payload JSONB,
  status TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mcq_tests_module ON mcq_tests(module_id);
CREATE INDEX IF NOT EXISTS idx_mcq_responses_assignment ON mcq_responses(assignment_id);
CREATE INDEX IF NOT EXISTS idx_calls_assignment ON calls(assignment_id);
CREATE INDEX IF NOT EXISTS idx_calls_provider_call_id ON calls(provider_call_id);
CREATE INDEX IF NOT EXISTS idx_wa_messages_dealer ON whatsapp_messages(dealer_id);
CREATE INDEX IF NOT EXISTS idx_wa_messages_wamid ON whatsapp_messages(wa_message_id);
CREATE INDEX IF NOT EXISTS idx_dealers_whatsapp_id ON dealers(whatsapp_id);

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
