# DealerGuru — Claude Code Build Prompt

## WHAT IS THIS

Build a full-stack platform called **DealerGuru** — a WhatsApp-based AI voice training system for paint/building materials companies (Asian Paints, Berger, Nerolac, Pidilite) and electronics companies (Havells, Crompton, Polycab, Syska).

**How it works in plain English:**

1. A brand (e.g., Asian Paints) uploads a new product document — say "SmartCare Damp Proof" waterproofing paint
2. The AI reads the document and auto-generates a 10-minute voice training module
3. The brand assigns this training to their 70,000 dealers across India
4. Each dealer gets a WhatsApp message: "Namaste Ramesh ji, Asian Paints ne naya waterproofing product launch kiya hai. Kya aap 10 minute ka training lena chahenge? Reply YES"
5. Dealer replies YES → AI starts a voice conversation on WhatsApp
6. AI teaches the product features, pricing, how to pitch to painters/customers, comparison with competitors
7. AI asks questions: "Agar painter bole ki Dr. Fixit sasta hai, toh aap kya bolenge?"
8. Dealer answers via voice note → AI evaluates → scores the response
9. After 8-10 questions, dealer gets a score and certificate
10. Brand manager sees a live dashboard: which dealers completed, who scored high, which regions are weak, what topics dealers struggle with

**The industries we're building for:**

**Paints & Building Materials:**
- Products: Interior paints, exterior paints, waterproofing, wood finishes, wall textures, primers, putty, construction chemicals
- Dealers: Small paint shop owners in tier-2/3 towns, hardware store owners
- Language: Mostly Hindi, some regional
- Training needs: New product launches (quarterly), seasonal schemes (monthly), colour mixing machine updates, application techniques

**Electronics / Electricals:**
- Products: Switches, wires, cables, fans, water heaters, LED lights, MCBs, distribution boards
- Dealers: Electrical shop owners, hardware stores, building material shops
- Language: Hindi, regional
- Training needs: New product launches, safety certifications (BIS/ISI), pricing updates, scheme changes, installation guidance

---

## TECH STACK (FREE / LOW COST)

### Frontend
- **Next.js 14+ (App Router)** with TypeScript
- **Tailwind CSS** for styling
- **shadcn/ui** for UI components
- **Recharts** for dashboard charts and analytics
- **Framer Motion** for animations
- **Lucide React** for icons

### Backend & Database
- **Supabase** (free tier)
  - PostgreSQL database with pgvector extension
  - Auth (email magic link for managers, phone OTP for dealers)
  - Storage (for uploaded docs, generated audio files)
  - Edge Functions (serverless API logic)
  - Realtime (for live dashboard updates)
  - Row Level Security (RLS) on all tables

### AI Brain
- **Anthropic Claude API** (claude-sonnet-4-20250514)
  - Generate training modules from product documents
  - Conduct training conversations
  - Evaluate dealer responses
  - Generate analytics insights

### Voice — Text-to-Speech (AI speaks)
- **Google Cloud TTS** (free tier: 4 million characters/month)
  - Use `hi-IN` voices for Hindi
  - Use `en-IN` voices for English
  - Generate audio files, store in Supabase Storage
  - Fallback: Browser Web Speech API for web-based training

### Voice — Speech-to-Text (Dealer speaks)
- **OpenAI Whisper API** ($0.006/min — very cheap)
  - Excellent Hindi/Hinglish recognition
  - Handles noisy shop environments decently
  - Fallback: Browser Web Speech API for web-based sessions

### WhatsApp Integration
- **WhatsApp Business API via Twilio** (or Meta Cloud API)
  - Send template messages (training invitations)
  - Receive voice notes from dealers
  - Send voice notes back (AI responses)
  - Track delivery and read receipts
  - NOTE FOR MVP: Build the web-based version first, add WhatsApp later.
    For now, simulate the WhatsApp flow in a mobile-friendly web interface
    that looks and feels like a WhatsApp chat. This avoids WhatsApp Business
    API complexity during initial development.

### Document Processing
- **pdf-parse** (npm) for PDF text extraction
- **mammoth** (npm) for DOCX text extraction
- Text chunking + embedding for RAG

### Vector Search (RAG)
- **Supabase pgvector** extension (free)
- **OpenAI text-embedding-3-small** for generating embeddings ($0.02/1M tokens)

### PDF Certificate Generation
- **@react-pdf/renderer** for generating training certificates

### Deployment
- **Vercel** (free tier) for frontend
- **Supabase** (free tier) for backend

---

## DATABASE SCHEMA

```sql
-- Enable extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- COMPANIES (Brands like Asian Paints, Havells)
-- ============================================
CREATE TABLE companies (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,                    -- "Asian Paints"
  slug TEXT UNIQUE NOT NULL,             -- "asian-paints"
  industry TEXT NOT NULL CHECK (industry IN ('paints', 'electronics', 'building_materials', 'other')),
  logo_url TEXT,
  primary_color TEXT DEFAULT '#1a73e8',  -- brand color for white-labeling
  total_dealers INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- USERS (Brand managers + Admins)
-- ============================================
CREATE TABLE managers (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT DEFAULT 'manager' CHECK (role IN ('admin', 'manager', 'viewer')),
  designation TEXT,                      -- "Regional Sales Manager - North"
  region TEXT,                           -- "North India"
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DEALERS (The people being trained)
-- ============================================
CREATE TABLE dealers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,                   -- WhatsApp number (primary identifier)
  shop_name TEXT,                        -- "Sharma Paint House"
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  region TEXT,                           -- "North", "South", "East", "West"
  zone TEXT,                             -- More specific: "UP-East", "Rajasthan-West"
  dealer_code TEXT,                      -- Company's internal dealer ID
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
-- PRODUCTS (New product launches to train on)
-- ============================================
CREATE TABLE products (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  name TEXT NOT NULL,                    -- "SmartCare Damp Proof"
  category TEXT NOT NULL,                -- "Waterproofing", "Interior Paint", "Switches", "Fans"
  subcategory TEXT,                      -- "Exterior Wall", "Modular Switches"
  description TEXT,
  launch_date DATE,
  mrp_range TEXT,                        -- "₹350 - ₹2,500"
  key_features TEXT[],                   -- Array of USPs
  competitor_comparison JSONB,           -- {"Dr. Fixit": "More expensive but less coverage", ...}
  target_customer TEXT,                  -- "Home owners renovating bathrooms"
  product_image_url TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('upcoming', 'active', 'discontinued')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DOCUMENTS (Product PDFs, brochures, spec sheets)
-- ============================================
CREATE TABLE documents (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  product_id UUID REFERENCES products(id),
  title TEXT NOT NULL,                   -- "SmartCare Damp Proof - Dealer Training Kit"
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx', 'txt', 'pptx')),
  raw_text TEXT,
  page_count INTEGER,
  status TEXT DEFAULT 'processing' CHECK (status IN ('processing', 'ready', 'error')),
  uploaded_by UUID REFERENCES managers(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DOCUMENT CHUNKS (For RAG retrieval)
-- ============================================
CREATE TABLE document_chunks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  company_id UUID REFERENCES companies(id) NOT NULL,
  chunk_text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  embedding VECTOR(1536),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_chunks_embedding ON document_chunks
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ============================================
-- TRAINING MODULES (Auto-generated from documents)
-- ============================================
CREATE TABLE training_modules (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  product_id UUID REFERENCES products(id),
  title TEXT NOT NULL,                   -- "SmartCare Damp Proof - नया वॉटरप्रूफिंग प्रोडक्ट"
  description TEXT,
  language TEXT DEFAULT 'hi',
  
  -- AI-generated training structure
  training_outline JSONB NOT NULL,
  /*
    {
      "introduction": "Brief product intro for the AI to speak",
      "topics": [
        {
          "id": 1,
          "title": "Product Features",
          "teaching_script": "What the AI should teach about this topic",
          "key_points": ["5L coverage", "10 year warranty", "easy application"],
          "questions": [
            {
              "question": "Agar customer pooche ki yeh kitne area mein lagega, toh aap kya bolenge?",
              "expected_answer_points": ["5 litre covers 50 sq ft", "2 coat application", "mention warranty"],
              "difficulty": "easy"
            }
          ]
        },
        {
          "id": 2,
          "title": "Competitor Comparison",
          "teaching_script": "How this product is better than Dr. Fixit and Berger WeatherCoat",
          "key_points": [...],
          "questions": [...]
        },
        {
          "id": 3,
          "title": "Customer Objection Handling",
          "teaching_script": "Common objections and how to handle them",
          "key_points": [...],
          "questions": [
            {
              "question": "Customer bolta hai ki yeh toh mehenga hai, Dr. Fixit sasta mil jayega. Aap kya bolenge?",
              "expected_answer_points": ["better coverage per litre", "longer warranty", "no reapplication needed"],
              "difficulty": "hard"
            }
          ]
        }
      ],
      "closing": "Congratulations message and summary"
    }
  */
  
  total_topics INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  passing_score INTEGER DEFAULT 60,      -- percentage
  estimated_duration_mins INTEGER DEFAULT 10,
  
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_by UUID REFERENCES managers(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TRAINING CAMPAIGNS (Batch assignments)
-- ============================================
CREATE TABLE training_campaigns (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  title TEXT NOT NULL,                   -- "SmartCare Launch Training - April 2026"
  
  -- Targeting
  target_regions TEXT[],                 -- ["North", "West"] or empty for all
  target_states TEXT[],                  -- ["UP", "Rajasthan"] or empty for all
  target_dealer_types TEXT[],            -- ["retail", "wholesale"] or empty for all
  
  total_dealers_targeted INTEGER DEFAULT 0,
  total_completed INTEGER DEFAULT 0,
  total_passed INTEGER DEFAULT 0,
  average_score DECIMAL(5,2) DEFAULT 0,
  
  -- Schedule
  start_date TIMESTAMPTZ NOT NULL,
  deadline TIMESTAMPTZ NOT NULL,
  reminder_frequency TEXT DEFAULT 'daily' CHECK (reminder_frequency IN ('daily', 'alternate_days', 'weekly', 'none')),
  
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'completed', 'cancelled')),
  created_by UUID REFERENCES managers(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- DEALER TRAINING ASSIGNMENTS (Individual)
-- ============================================
CREATE TABLE dealer_assignments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  campaign_id UUID REFERENCES training_campaigns(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  
  status TEXT DEFAULT 'pending' CHECK (status IN (
    'pending',        -- not yet sent
    'invited',        -- WhatsApp message sent
    'seen',           -- dealer opened/read
    'in_progress',    -- dealer started training
    'completed',      -- training finished
    'passed',         -- scored above passing
    'failed',         -- scored below passing
    'expired'         -- deadline passed without completion
  )),
  
  invited_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  score INTEGER,                         -- 0-100
  attempts INTEGER DEFAULT 0,
  reminders_sent INTEGER DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, dealer_id)
);

-- ============================================
-- TRAINING SESSIONS (Actual conversation)
-- ============================================
CREATE TABLE training_sessions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  assignment_id UUID REFERENCES dealer_assignments(id) NOT NULL,
  dealer_id UUID REFERENCES dealers(id) NOT NULL,
  module_id UUID REFERENCES training_modules(id) NOT NULL,
  company_id UUID REFERENCES companies(id) NOT NULL,
  
  -- Conversation state
  current_topic_index INTEGER DEFAULT 0,
  current_phase TEXT DEFAULT 'introduction' CHECK (current_phase IN (
    'introduction', 'teaching', 'questioning', 'quiz', 'completed'
  )),
  
  -- Conversation log
  messages JSONB DEFAULT '[]',
  /*
    [
      {
        "role": "ai",
        "content": "Namaste Ramesh ji! Aaj hum Asian Paints ka naya product sikhenge...",
        "audio_url": "https://storage.supabase.co/audio/xxx.mp3",
        "timestamp": "2026-04-10T10:30:00Z"
      },
      {
        "role": "dealer",
        "content": "Haan ji, bataiye",
        "audio_url": "https://storage.supabase.co/audio/yyy.mp3",
        "transcript": "Haan ji, bataiye",
        "timestamp": "2026-04-10T10:30:15Z"
      }
    ]
  */
  
  -- Scoring
  topic_scores JSONB DEFAULT '{}',
  /*
    {
      "Product Features": {"asked": 2, "correct": 2, "score": 100},
      "Competitor Comparison": {"asked": 2, "correct": 1, "score": 50},
      "Objection Handling": {"asked": 3, "correct": 1, "score": 33}
    }
  */
  questions_asked INTEGER DEFAULT 0,
  correct_answers INTEGER DEFAULT 0,
  final_score INTEGER,
  
  -- Meta
  language_used TEXT DEFAULT 'hi',
  duration_seconds INTEGER,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  
  -- Insights
  weak_topics TEXT[],                    -- topics where dealer scored low
  strong_topics TEXT[],                  -- topics where dealer scored high
  ai_feedback TEXT                       -- AI-generated summary of dealer's understanding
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
  
  certificate_number TEXT UNIQUE NOT NULL, -- "AP-SC-2026-04-00142"
  dealer_name TEXT NOT NULL,
  product_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  issued_at TIMESTAMPTZ DEFAULT NOW(),
  valid_until TIMESTAMPTZ,               -- some training expires annually
  pdf_url TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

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

-- All tables filtered by company_id for multi-tenant isolation
-- Managers see only their company's data
-- Dealers see only their own assignments and sessions
```

---

## APPLICATION PAGES & FEATURES

### MANAGER SIDE (Desktop Dashboard)

```
app/
├── (auth)/
│   ├── login/page.tsx                  -- Manager login (email magic link)
│   └── register/page.tsx               -- Company registration
│
├── (dashboard)/                        -- Protected, manager-only
│   ├── layout.tsx                      -- Sidebar + topbar + company branding
│   │
│   ├── page.tsx                        -- HOME DASHBOARD
│   │   Show:
│   │   - Active campaigns count
│   │   - Total dealers trained this month
│   │   - Overall completion rate (big number + trend)
│   │   - Average score across all trainings
│   │   - Line chart: trainings completed per day (last 30 days)
│   │   - Bar chart: completion rate by region (North/South/East/West)
│   │   - Donut chart: dealer status (completed/in-progress/pending/expired)
│   │   - Table: Recent completions (dealer name, product, score, time)
│   │   - Alert banner: "45 dealers haven't started SmartCare training (deadline: 3 days)"
│   │
│   ├── products/
│   │   ├── page.tsx                    -- LIST ALL PRODUCTS
│   │   │   Grid of product cards showing:
│   │   │   - Product image/icon
│   │   │   - Name, category, launch date
│   │   │   - Training status badge (draft/active/no training yet)
│   │   │   - Quick stats: X dealers trained, avg score Y%
│   │   │
│   │   ├── new/page.tsx               -- ADD NEW PRODUCT
│   │   │   Form: name, category, subcategory, MRP range,
│   │   │   key features (tag input), competitor comparison,
│   │   │   target customer, product image upload
│   │   │
│   │   └── [id]/page.tsx             -- PRODUCT DETAIL
│   │       - Product info
│   │       - Upload training documents (drag & drop zone)
│   │       - List of uploaded docs with processing status
│   │       - Button: "Generate Training Module from Documents"
│   │       - Training module preview & edit
│   │       - Training analytics for this product
│   │
│   ├── training/
│   │   ├── page.tsx                    -- ALL TRAINING MODULES
│   │   │   List with: module name, product, language,
│   │   │   questions count, avg score, status
│   │   │
│   │   ├── [id]/page.tsx             -- MODULE DETAIL & EDITOR
│   │   │   - View/edit AI-generated training outline
│   │   │   - Preview: "Play" the training as if you're a dealer
│   │   │   - Edit questions, teaching scripts, expected answers
│   │   │   - Set passing score, duration
│   │   │   - Button: "Launch Campaign"
│   │   │
│   │   └── [id]/campaign/page.tsx    -- CREATE CAMPAIGN
│   │       - Select target: All dealers / By region / By state / By type
│   │       - Set deadline
│   │       - Set reminder frequency
│   │       - Preview: "This will reach X dealers"
│   │       - Launch button
│   │
│   ├── dealers/
│   │   ├── page.tsx                    -- DEALER DIRECTORY
│   │   │   Searchable, filterable table:
│   │   │   - Name, phone, shop, city, state, region
│   │   │   - Total trainings completed
│   │   │   - Average score (color coded: green >70, yellow >50, red <50)
│   │   │   - Last trained date
│   │   │   - Status badge (active/inactive)
│   │   │   Filters: region, state, score range, training status
│   │   │   Bulk actions: import CSV, export CSV
│   │   │
│   │   ├── import/page.tsx            -- BULK IMPORT DEALERS
│   │   │   CSV upload with column mapping
│   │   │   Required: name, phone, city, state
│   │   │   Optional: shop_name, dealer_code, region, zone
│   │   │
│   │   └── [id]/page.tsx             -- INDIVIDUAL DEALER PROFILE
│   │       - Dealer info
│   │       - Training history timeline
│   │       - Score trend chart
│   │       - Strengths & weaknesses (from AI analysis)
│   │       - All certificates
│   │
│   ├── campaigns/
│   │   ├── page.tsx                    -- ALL CAMPAIGNS
│   │   │   Table: campaign name, product, target dealers,
│   │   │   completion %, avg score, deadline, status
│   │   │
│   │   └── [id]/page.tsx             -- CAMPAIGN DETAIL (LIVE TRACKER)
│   │       This is the KEY page brand managers will watch:
│   │       - Big numbers: Total targeted / Invited / Started / Completed / Passed
│   │       - Progress bar showing real-time completion
│   │       - MAP VIEW: India map with state-wise completion (color intensity)
│   │       - Table: Individual dealer status (sortable, filterable)
│   │       - Region leaderboard (which region completed fastest)
│   │       - Score distribution histogram
│   │       - Topic-wise comprehension heatmap
│   │       - "Send Reminder" button for pending dealers
│   │       - Export report (PDF/Excel)
│   │
│   ├── analytics/page.tsx             -- DEEP ANALYTICS
│   │   - Training completion trends over months
│   │   - Region-wise performance comparison
│   │   - Product-wise training effectiveness
│   │   - Knowledge gap analysis: "62% of dealers in UP can't handle pricing objection"
│   │   - Dealer performance tiers: Top performers / Needs improvement / At risk
│   │   - Time analysis: average completion time, best time of day for training
│   │
│   └── settings/page.tsx             -- COMPANY SETTINGS
│       - Company profile, logo, brand colors
│       - Team management (add managers)
│       - Default training language
│       - Notification preferences
│       - API keys (for future WhatsApp integration)
```

### DEALER SIDE (Mobile-First Web App — Looks Like WhatsApp Chat)

```
app/
├── (dealer)/
│   ├── layout.tsx                      -- Minimal mobile layout, no sidebar
│   │
│   ├── page.tsx                        -- DEALER HOME
│   │   After phone number verification:
│   │   - Greeting: "Namaste Ramesh ji 🙏"
│   │   - Pending trainings list (cards with product image, title, deadline)
│   │   - Completed trainings (with scores and certificates)
│   │   - Overall stats: trainings done, avg score, rank among dealers
│   │
│   └── train/[assignmentId]/page.tsx  -- ⭐ THE TRAINING SESSION ⭐
│
│       THIS IS THE MOST IMPORTANT PAGE IN THE ENTIRE APP.
│       Design it to look and feel like a WhatsApp chat.
│
│       Layout:
│       ┌─────────────────────────────────────┐
│       │ ← Back    SmartCare Training    ⋮  │
│       │           Asian Paints 🎨           │
│       ├─────────────────────────────────────┤
│       │                                     │
│       │  ┌──────────────────────┐          │
│       │  │ 🤖 AI Trainer         │          │
│       │  │ "Namaste Ramesh ji!   │          │
│       │  │  Aaj hum SmartCare    │          │
│       │  │  Damp Proof ke baare  │          │
│       │  │  mein sikhenge..."    │          │
│       │  │  🔊 ▶ 0:23           │          │
│       │  └──────────────────────┘          │
│       │                           10:30 AM  │
│       │                                     │
│       │          ┌──────────────────────┐  │
│       │          │ "Haan ji, bataiye"   │  │
│       │          │ 🎤 0:04              │  │
│       │          └──────────────────────┘  │
│       │  10:30 AM                          │
│       │                                     │
│       │  ┌──────────────────────┐          │
│       │  │ 🤖 AI Trainer         │          │
│       │  │ "SmartCare Damp Proof │          │
│       │  │  ek waterproofing     │          │
│       │  │  solution hai jo..."  │          │
│       │  │  🔊 ▶ 0:45           │          │
│       │  └──────────────────────┘          │
│       │                                     │
│       │  ── Progress: Topic 1/5 ─────────  │
│       │  ████████░░░░░░░░░░░░░░ 20%       │
│       │                                     │
│       ├─────────────────────────────────────┤
│       │                                     │
│       │  🎤 Hold to speak    ⌨️ Type       │
│       │                                     │
│       └─────────────────────────────────────┘
│
│       FUNCTIONALITY:
│       1. AI messages appear as chat bubbles (left side)
│       2. Each AI message has audio player (auto-plays)
│       3. Dealer holds mic button to record voice response
│       4. Voice is transcribed and shown as text bubble (right side)
│       5. AI evaluates, responds with next teaching or question
│       6. Progress bar shows which topic / how far along
│       7. At end: score animation, certificate download button
│       8. Text input available as fallback (some dealers prefer typing)
│
│       VOICE FLOW:
│       - AI message arrives → auto-generate audio via Google TTS
│       - Audio plays automatically (dealer listens)
│       - Dealer presses and holds mic button
│       - Browser records audio
│       - Audio sent to Whisper API for transcription
│       - Transcribed text sent to Claude for evaluation
│       - Claude responds → TTS generates audio → plays to dealer
│       - Loop continues until training complete
```

---

## CORE API ROUTES

### 1. Document Processing (Upload → Chunk → Embed)

```
POST /api/documents/process
  Input: { documentId }
  Steps:
    1. Download file from Supabase Storage
    2. Extract text (pdf-parse / mammoth)
    3. Clean text (remove headers/footers/page numbers)
    4. Chunk into 500-token segments with 100-token overlap
    5. Generate embeddings via OpenAI
    6. Store chunks + embeddings in document_chunks table
    7. Update document status to 'ready'
```

### 2. Generate Training Module (Documents → Training Outline)

```
POST /api/training/generate
  Input: { productId, documentIds[], language }
  Steps:
    1. Fetch all document text for given documents
    2. Send to Claude with this system prompt:

    ---
    You are a training designer for {company_name}, a {industry} company in India.
    Create a voice-based training module for dealers/shopkeepers.

    PRODUCT: {product_name}
    CATEGORY: {category}
    LANGUAGE: {language}

    PRODUCT DOCUMENTATION:
    {full_document_text}

    Generate a training outline in JSON format. This training will be
    conducted as a VOICE CONVERSATION on WhatsApp with small-town
    dealers who speak Hindi/Hinglish.

    RULES:
    - Keep language SIMPLE. Think shopkeeper in Meerut, not MBA graduate.
    - Use Hinglish naturally: "Yeh product ka USP yeh hai ki..."
    - Create 4-6 topics maximum
    - Each topic: 1-2 teaching points + 1-2 verbal questions
    - Questions must be SCENARIO-BASED:
      NOT: "SmartCare mein kya features hain?" (rote memory)
      YES: "Painter aake bole ki waterproofing mein Dr. Fixit lagao,
            toh aap kya bolenge?" (real selling scenario)
    - Include competitor objection handling
    - Include pricing/scheme related questions
    - Total 8-12 questions across all topics
    - Each AI teaching segment should be MAX 3 sentences (this is voice!)
    ---

    3. Parse Claude's JSON response
    4. Create training_module record
    5. Return module for manager to review/edit
```

### 3. Training Conversation (The Core Brain)

```
POST /api/training/chat
  Input: { sessionId, dealerMessage, messageType: 'voice' | 'text' }
  Steps:
    1. Get session state (current topic, conversation history, scores)
    2. Get training module outline
    3. RAG: Search relevant document chunks for dealer's message
    4. Send to Claude:

    ---
    You are a friendly product trainer for {company_name}.
    You are training a dealer named {dealer_name} from {city}, {state}.
    The dealer speaks {language}.

    PRODUCT: {product_name}
    TRAINING OUTLINE: {training_outline_json}

    CURRENT STATE:
    - Phase: {teaching/questioning/quiz}
    - Current topic: {topic_index} of {total_topics}
    - Questions asked: {n} of {total}
    - Correct so far: {correct_count}

    RELEVANT PRODUCT INFO:
    {rag_retrieved_chunks}

    CONVERSATION SO FAR:
    {conversation_history}

    DEALER'S LATEST MESSAGE: "{dealerMessage}"

    RESPOND AS THE TRAINER. RULES:
    1. Keep responses under 3 sentences (this is voice, not text)
    2. Speak in {language} naturally
    3. If dealer answered correctly: confirm briefly ("Bilkul sahi!") and move on
    4. If dealer answered wrong: explain correct answer simply, then re-ask differently
    5. If dealer answered partially: acknowledge what's right, add what's missing
    6. Be encouraging: "Bahut achha Ramesh ji!" when they get it right
    7. After teaching a topic, ask a scenario question
    8. Use real-world examples from paint/hardware shops
    9. If in quiz phase: ask questions faster, just evaluate, don't re-teach

    RESPOND IN THIS JSON FORMAT:
    {
      "message": "Your spoken response in Hindi/Hinglish",
      "evaluation": {
        "was_question_asked": boolean,
        "dealer_answer_correct": true | false | "partial" | null,
        "score_for_answer": 0-100 | null,
        "topic": "current topic name",
        "feedback_note": "internal note on dealer's understanding"
      },
      "next_state": {
        "phase": "teaching" | "questioning" | "quiz" | "completed",
        "topic_index": number,
        "questions_asked": number,
        "correct_answers": number,
        "is_complete": boolean
      }
    }
    ---

    5. Parse response
    6. Update session state in database
    7. If complete: calculate final score, generate certificate if passed
    8. Return AI message for TTS generation
```

### 4. Text-to-Speech Generation

```
POST /api/tts/generate
  Input: { text, language }
  Steps:
    1. Call Google Cloud TTS API with text and language
       - Voice: hi-IN-Wavenet-A (Hindi female) or hi-IN-Wavenet-B (Hindi male)
       - AudioEncoding: MP3
       - SpeakingRate: 0.9 (slightly slower for clarity)
    2. Save audio file to Supabase Storage
    3. Return audio URL
  Fallback:
    If Google TTS quota exhausted, return text for browser speechSynthesis
```

### 5. Speech-to-Text (Dealer Voice → Text)

```
POST /api/stt/transcribe
  Input: { audioBlob, language }
  Steps:
    1. Send audio to OpenAI Whisper API
       - model: "whisper-1"
       - language: "hi" or "en"
    2. Return transcription text
  Fallback:
    Use browser webkitSpeechRecognition for real-time transcription
```

### 6. Campaign Launch

```
POST /api/campaigns/launch
  Input: { moduleId, targetRegions[], targetStates[], targetDealerTypes[], deadline }
  Steps:
    1. Query matching dealers based on filters
    2. Create campaign record
    3. Create dealer_assignment record for each dealer
    4. Queue WhatsApp invitation messages (or mark as 'invited' for web flow)
    5. Return campaign stats
```

---

## DESIGN DIRECTION

### Manager Dashboard
- **Aesthetic:** Clean, professional, data-heavy. Think Mixpanel meets Notion.
- **Colors:** White background, company brand color as accent, dark text
- **Typography:** Use "DM Sans" for headings, "Inter" for body (exception: we use Inter here because it's genuinely the best for data dashboards)
- **Charts:** Use Recharts with smooth animations. Consistent color palette.
- **Key design element:** The India MAP view on campaign tracker — states colored by completion rate (green to red gradient). This is the "wow" factor for managers.

### Dealer Training Interface
- **Aesthetic:** WhatsApp-like. Green header. Chat bubbles. Familiar to every Indian.
- **Colors:** WhatsApp green (#075E54) header, light beige (#ECE5DD) chat background, white/green bubbles
- **Typography:** System font stack (like WhatsApp uses)
- **Key design element:** The voice recording button — large, centered, with pulse animation when recording. Must feel natural to any shopkeeper.
- **Mobile-first:** This MUST work perfectly on a ₹8,000 Android phone on 4G.

---

## BUILD SEQUENCE

### Week 1: Foundation + Document Pipeline
- Day 1: Next.js setup, Supabase tables, auth flow
- Day 2: Manager dashboard layout (sidebar, topbar, routing)
- Day 3: Product CRUD (add/list/view products)
- Day 4: Document upload + text extraction + chunking
- Day 5: pgvector setup + embedding generation + RAG search

### Week 2: Training Module Generation + Campaign System
- Day 6: "Generate Training" button → Claude generates outline → store
- Day 7: Training module editor (view/edit outline, questions)
- Day 8: Dealer management (add, import CSV, list, filter)
- Day 9: Campaign creation (select module, target dealers, set deadline)
- Day 10: Campaign tracker page (stats, dealer list, progress)

### Week 3: THE TRAINING SESSION (Most Critical)
- Day 11: Dealer login (phone OTP or magic link), dealer home page
- Day 12: Training session page — chat UI, message bubbles
- Day 13: TTS integration (Google Cloud TTS → audio playback)
- Day 14: STT integration (mic recording → Whisper transcription)
- Day 15: Full conversation loop with Claude (teach → question → evaluate → loop)

### Week 4: Scoring, Analytics, Polish
- Day 16: Scoring engine + certificate PDF generation
- Day 17: Dashboard analytics (charts, heatmaps, region comparisons)
- Day 18: Campaign live tracker with India map view
- Day 19: Mobile polish, error handling, loading states
- Day 20: Deploy to Vercel + Supabase. End-to-end test.

---

## SAMPLE DATA TO PRE-LOAD

Create seed data for demo purposes:

**Company:** Asian Paints (industry: paints)
**Products:**
1. SmartCare Damp Proof (Waterproofing)
2. Royale Luxury Emulsion (Interior Premium)
3. Apex Ultima Weather Proof (Exterior)

**Company:** Havells India (industry: electronics)
**Products:**
1. Havells REO Modular Switches (New range)
2. Havells Stealth Air BLDC Fan (Energy efficient)
3. Havells Instanio Prime Water Heater

**Dealers:** Generate 50 sample dealers across:
- 10 in UP (Hindi)
- 10 in Rajasthan (Hindi)
- 10 in Maharashtra (Hinglish)
- 10 in Tamil Nadu (English)
- 10 in Karnataka (English)

**Sample Training Module:** Pre-generate one complete training module for "SmartCare Damp Proof" with all topics, questions, and expected answers so the demo works immediately.

---

## ENV VARIABLES

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GOOGLE_CLOUD_TTS_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## CRITICAL REMINDERS

1. **The training session page is 70% of the product.** Spend most effort here.
2. **Mobile-first for dealer side.** Test on small screen. Large touch targets.
3. **Hindi is primary language.** All AI responses default to Hindi. English is secondary.
4. **Audio must work on Android Chrome.** Most dealers use cheap Android phones.
5. **Keep AI responses SHORT.** Max 3 sentences. This is voice, not text.
6. **Don't build WhatsApp integration yet.** Build the web version first that SIMULATES the WhatsApp experience. Real WhatsApp Business API integration is Phase 2.
7. **Modular TTS/STT.** Build abstraction layers so Google TTS can be swapped with Chatterbox/ElevenLabs later without touching the rest of the code.
8. **Pre-load demo data.** The app should work out-of-the-box with sample products, dealers, and one training module ready to go.
9. **The India map on campaign tracker is the demo-killer feature.** Brand managers will love seeing state-wise completion in real-time. Use a simple SVG India map with states colored by completion percentage.
