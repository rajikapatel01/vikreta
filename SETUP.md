# DealerGuru Setup Guide

Complete step-by-step guide to get DealerGuru running locally and in production.

## What You're Building

A standalone web platform where:
- **Brand managers** log in at `/login`, upload product docs, generate AI training modules, and track dealer progress
- **Dealers** go to `/dealer` on their phone browser, take voice-based AI training, get certificates

No WhatsApp integration — it's a pure web app. Dealers just open a link in Chrome on their Android phone.

---

## Tech Stack (Final)

| Purpose | Service |
|---------|---------|
| Frontend + API | Next.js 16 (App Router) |
| Database + Auth + Storage | Supabase (free tier) |
| LLM (training generation + conversations) | **Groq** — `llama-3.3-70b-versatile` |
| Speech-to-Text (dealer voice → text) | **Groq** — `whisper-large-v3` |
| Text-to-Speech (AI voice) | **Browser Web Speech API** (no API key needed) |
| PDF Certificates | @react-pdf/renderer (client-side) |

---

## Step 1: Get Your API Keys

### 1a. Groq API Key (for AI + voice transcription)

1. Go to **https://console.groq.com/**
2. Sign up / sign in (free — no credit card required)
3. Go to **API Keys** → **Create API Key**
4. Copy the key (starts with `gsk_...`)

**Groq free tier limits:**
- Llama 3.3 70B: 30 requests/min, 14,400 requests/day
- Whisper: plenty of headroom for demos
- This is more than enough for testing + a small deployment

### 1b. Supabase Project

1. Go to **https://supabase.com/** → Sign up
2. Create a new project:
   - **Name:** dealerguru (or anything)
   - **Password:** set a strong DB password (save it)
   - **Region:** pick closest (e.g., Mumbai or Singapore for India)
   - **Plan:** Free
3. Wait ~2 minutes for the project to provision
4. Once ready, go to **Settings → API** and grab:
   - `Project URL` → this is `NEXT_PUBLIC_SUPABASE_URL`
   - `anon / public` key → this is `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → this is `SUPABASE_SERVICE_ROLE_KEY` (keep secret!)

---

## Step 2: Set Up the Database

In your Supabase project, go to **SQL Editor → New Query**. Run these three SQL files **in order**:

### 2a. Run `supabase/migrations/001_initial_schema.sql`

This creates all 11 tables (companies, managers, dealers, products, documents, document_chunks, training_modules, training_campaigns, dealer_assignments, training_sessions, certificates) and enables Row-Level Security.

Copy the file contents, paste in SQL Editor, click **Run**.

### 2b. Run `supabase/migrations/002_functions.sql`

Creates the `update_dealer_stats()` helper function used to recompute a dealer's average score after each training completion.

### 2c. Run `supabase/migrations/003_storage.sql`

Creates two storage buckets:
- `documents` (private) — for uploaded product PDFs/DOCX
- `audio` (public) — reserved for any generated audio files

**Verify:** Go to **Table Editor** — you should see all 11 tables. Go to **Storage** — you should see the `documents` and `audio` buckets.

---

## Step 3: Configure Environment Variables

Open `.env.local` in the project root and fill in:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...

# Groq
GROQ_API_KEY=gsk_...

# App URL (leave as localhost for dev)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Step 4: Seed Demo Data

Start the dev server:

```bash
npm install
npm run dev
```

Once it's running on `http://localhost:3000`, open a second terminal and run:

```bash
curl -X POST http://localhost:3000/api/seed
```

This creates:
- 2 companies (Asian Paints, Havells India)
- 6 products (3 per company)
- 50 dealers across 5 states
- 1 pre-built training module for SmartCare Damp Proof (ready to demo immediately)

You should see a response like:
```json
{ "success": true, "companies": 2, "products": 6, "dealers": 50 }
```

---

## Step 5: Try It Out

### Manager Dashboard
1. Go to `http://localhost:3000/login`
2. Click **"Enter Demo Dashboard"** (skip the magic link for demo)
3. Explore: Products → SmartCare Damp Proof → Generate Training Module
4. View Campaigns → click any campaign → see the India map with state-wise progress

### Dealer Training (the core experience)
1. Open `http://localhost:3000/dealer` on your phone (or mobile view in browser dev tools)
2. Click a pending training
3. Allow microphone access when prompted
4. Listen to the AI greeting (speaks Hindi via your browser's speech synthesis)
5. **Hold the mic button** to answer → release to send
6. Groq Whisper transcribes your speech → Groq Llama evaluates your answer
7. Continue through 4 topics, ~8 questions
8. At the end: see your score + download PDF certificate

---

## Step 6: Deploy to Production

### Deploy to Vercel

```bash
npm i -g vercel
vercel
```

During deployment:
- Vercel will ask to link your project
- Add all 5 environment variables from `.env.local` when prompted (or in the Vercel dashboard)
- Set `NEXT_PUBLIC_APP_URL` to your Vercel URL

### Update Supabase Auth Settings

In Supabase dashboard → **Authentication → URL Configuration**:
- Add your Vercel URL to **Redirect URLs** (e.g., `https://yourapp.vercel.app/`)

---

## How the Flow Works (Technical)

### Training Module Generation
1. Manager uploads a product PDF
2. `/api/documents/upload` stores it in Supabase Storage + creates a `documents` row
3. `/api/documents/process` downloads it, extracts text with `pdf-parse` or `mammoth`, chunks it, stores chunks in `document_chunks`
4. Manager clicks "Generate Training Module"
5. `/api/training/generate` sends full doc text to **Groq Llama 3.3 70B** with a structured prompt
6. Groq returns JSON: `{ introduction, topics: [{ teaching_script, questions: [...] }], closing }`
7. Saved to `training_modules` table

### Dealer Training Session
1. Dealer opens `/dealer/train/[assignmentId]`
2. Page creates a `training_sessions` row and calls `/api/training/chat` with no dealer message
3. Groq Llama returns the opening greeting
4. Browser SpeechSynthesis speaks it in Hindi (hi-IN voice)
5. Dealer holds mic → browser records audio blob
6. Audio sent to `/api/stt` → Groq Whisper returns Hindi transcription
7. Text sent to `/api/training/chat` with session context
8. Groq Llama evaluates the answer (correct/partial/wrong), updates scores, decides next phase
9. Repeat until training complete
10. Final score stored → certificate can be downloaded

### Why No Embeddings (RAG Simplified)
The spec originally used OpenAI embeddings + pgvector for RAG. We removed that because:
- Groq doesn't offer embeddings API
- Product docs are small (5-30 pages), so simple keyword matching works
- Llama 3.3 has a 128K context window — we can just include full doc text in the prompt
- `/api/training/chat` does a basic keyword scoring over `document_chunks` to pick the top 2-3 relevant chunks

---

## Troubleshooting

### "Failed to parse AI response"
Groq rate limit hit. Wait 60 seconds and retry. Free tier is 30 req/min.

### Mic button doesn't record
- Must be HTTPS in production (or `localhost` in dev) for `getUserMedia` to work
- Chrome/Edge/Safari support it; Firefox on Android may have issues
- Check browser console for permission errors

### TTS voice sounds robotic
That's browser SpeechSynthesis. For better voices, upgrade to a paid TTS service later (ElevenLabs, Azure) and swap out the `use-tts.ts` hook.

### Documents stuck in "processing"
- Check `/api/documents/process` logs in your terminal
- Make sure the `documents` bucket exists in Supabase Storage
- Check that your `SUPABASE_SERVICE_ROLE_KEY` is correct

### "Row Level Security policy violated"
You're running in demo mode without an authenticated user. Either:
- Sign in via the `/login` magic link to create a proper session, OR
- Use the service role key on the server (API routes already do this)

### Browser can't speak Hindi
On Android: Settings → Language & Input → Text-to-Speech → Download Hindi voice data. Chrome on desktop should have hi-IN built-in.

---

## File Structure Reference

```
dealerguru/
├── src/
│   ├── app/
│   │   ├── (auth)/login, register         — magic-link auth
│   │   ├── (dashboard)/                   — manager dashboard (protected)
│   │   │   ├── page.tsx                   — home dashboard with charts
│   │   │   ├── products/                  — product CRUD + doc upload
│   │   │   ├── training/                  — AI training module editor
│   │   │   ├── dealers/                   — dealer directory + CSV import
│   │   │   ├── campaigns/                 — live tracker with India map
│   │   │   ├── analytics/                 — deep analytics
│   │   │   └── settings/                  — company settings
│   │   ├── (dealer)/
│   │   │   └── dealer/
│   │   │       ├── page.tsx               — dealer home (mobile)
│   │   │       └── train/[assignmentId]/  — THE training chat page
│   │   └── api/
│   │       ├── training/generate          — Groq LLM builds module
│   │       ├── training/chat              — Groq LLM converses + scores
│   │       ├── stt                        — Groq Whisper transcription
│   │       ├── tts                        — Browser speech fallback
│   │       ├── documents/upload + process — file upload + text extraction
│   │       ├── campaigns/launch           — targeting + assignments
│   │       ├── certificates/generate      — cert record + PDF download
│   │       └── seed                       — load demo data
│   ├── components/
│   │   ├── ui/                            — shadcn components
│   │   ├── dashboard/                     — sidebar, topbar, india-map, stat-card
│   │   ├── dealer/                        — add-dealer-dialog
│   │   └── training/                      — certificate-pdf
│   ├── lib/
│   │   ├── supabase/                      — client, server, middleware
│   │   ├── hooks/                         — use-voice-recorder, use-tts
│   │   └── types.ts                       — TypeScript types
│   └── middleware.ts
└── supabase/migrations/                   — 3 SQL files to run in order
```

---

## What's Ready vs What Needs Work

✅ **Fully working:**
- Full UI (manager dashboard + dealer chat)
- Supabase schema + RLS
- Groq Llama integration (generate + chat)
- Groq Whisper STT
- Browser TTS
- PDF certificate generation
- CSV import/export
- Seed data

⚠️ **Demo-mode only (needs real data flow):**
- Login uses "Enter Demo Dashboard" shortcut (real magic link is wired but untested)
- Dealer dashboard shows hardcoded dealer info (needs dealer-side phone OTP login for multi-dealer)
- Training session falls back to scripted demo responses if Groq fails

🔧 **Phase 2 additions:**
- Real dealer authentication (phone OTP via Supabase Auth SMS)
- Real-time dashboard updates (Supabase Realtime subscriptions)
- Better TTS (ElevenLabs / Azure Neural Voice)
- Email/SMS reminders for pending training
- Admin multi-company selector

---

## Summary of Database Actions

| What | Where | How |
|------|-------|-----|
| Run schema | Supabase SQL Editor | Paste `001_initial_schema.sql`, Run |
| Run functions | Supabase SQL Editor | Paste `002_functions.sql`, Run |
| Create buckets | Supabase SQL Editor | Paste `003_storage.sql`, Run |
| Seed demo data | Terminal | `curl -X POST http://localhost:3000/api/seed` |
| Verify setup | Supabase Dashboard | Check Table Editor shows 11 tables; Storage shows 2 buckets |

That's everything. You should be fully running in ~15 minutes.
