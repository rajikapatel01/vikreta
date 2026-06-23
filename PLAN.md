# DealerGuru — WhatsApp + ElevenLabs Build Plan

The product: a company uploads a product PDF → dealers get the training material **on real WhatsApp** →
an **ElevenLabs AI voice call** teaches them the product (in Hindi) → an **MCQ test is sent in WhatsApp** →
results show up on the **company dashboard**. Backend/data = **Supabase**. Dashboard = existing Next.js app.

No lookalike app. We use the **official WhatsApp Business Platform (Meta Cloud API)** — the Meta-approved integration.

**Confirmed defaults:** 5 MCQs per test · 60% pass mark (3/5) · MCQ shown as WhatsApp **list message (4 options)** · primary language **Hindi/Hinglish**. (Schema migration `004_whatsapp_calls_mcq.sql` encodes these.)

---

## 1. Channel split (important)

"WhatsApp" and "the AI call" are two separate systems:

| Need | Channel | Vendor |
|------|---------|--------|
| Send training PDF, invite, MCQ test, results | **WhatsApp messages** | **Meta WhatsApp Cloud API** (official, Meta-approved) |
| The AI voice training | **Real phone call (PSTN)** | **ElevenLabs Conversational AI** dialing through **Twilio** |
| Data, auth, storage, source of truth | Database | **Supabase** |
| Dashboard + orchestration + webhooks | Web app | **Next.js on Vercel** (already built) |

> The voice call is a **normal phone call**, not a call inside WhatsApp. WhatsApp's in-app Business
> Calling API is brand new and ElevenLabs can't natively bridge into it. The robust, compliant path is:
> **WhatsApp for text/MCQ + ElevenLabs↔Twilio for the voice call.** The dealer just answers their phone.

---

## 2. End-to-end flow

```
COMPANY (dashboard)                          DEALER
   │ 1. upload product PDF
   │ 2. launch campaign (target dealers)
   ▼
Next.js orchestrator ──3a. WhatsApp template invite + PDF──▶ 📱 WhatsApp
   │                 └─3b. start ElevenLabs outbound call ──▶ ☎️ phone rings
   │                                                            │
   │   4. AI teaches product in Hindi (PDF = knowledge base)    │
   │   5. call ends → ElevenLabs post-call webhook ────────────▶│
   ▼
Next.js ──6. send MCQ test (WhatsApp interactive buttons/list)─▶ 📱 WhatsApp
   │   7. dealer taps answers → WhatsApp webhook ──────────────▶│
   │   8. score → store in Supabase → mark pass/fail            │
   ▼
Dashboard shows: who completed the call, who passed the test, scores, weak topics
```

---

## 3. Accounts to create (all start free; one needs a paid tier for calls)

### A. Meta WhatsApp Business Platform (Cloud API) — the "Meta-approved" layer
1. **Meta Business Account** — https://business.facebook.com
2. **Meta for Developers** app (type: *Business*) — https://developers.facebook.com → add the **WhatsApp** product.
   - Gives a **test sender number** (message up to 5 pre-verified recipients, no template needed) → we build/test immediately.
   - Gives a **WhatsApp Business Account (WABA) ID**, a **Phone Number ID**, and a 24h **access token**.
3. **Business Verification** (Meta reviews business docs) — required to message real dealers at scale. Takes a few days.
4. **Register a sender phone number** that is **NOT already used on normal WhatsApp**, set a **Display name** (Meta reviews it).
5. **Permanent token**: create a **System User** in Business settings → generate a non-expiring token for the backend.
6. **Message templates**: business-initiated messages (invite, reminders) need **pre-approved templates** (Meta reviews each, ~minutes-hours). Once a dealer replies, a **24-hour service window** opens in which we can send free-form messages — so the whole MCQ Q&A flows without templates.

**What we get to call:** `POST https://graph.facebook.com/<version>/<PHONE_NUMBER_ID>/messages`
- text, **document** (the training PDF), image
- **interactive** messages: reply buttons (≤3) or list (≤10 rows) → perfect for MCQ

### B. ElevenLabs — the AI voice agent
- Account at https://elevenlabs.io → **Conversational AI** → create an **Agent**.
  - Voice: a Hindi-capable voice. System prompt: the trainer persona. **Knowledge base = the product PDF.**
- **Telephony**: connect a **Twilio** number to the agent; use **outbound calling** to auto-dial dealers.
- ⚠️ Outbound phone calling needs a **paid tier (Creator or above)**. Free tier is browser-only.
- Configure a **post-call webhook** → transcript + duration + (optional) evaluation results.

### C. Twilio — the phone line ElevenLabs dials through
- Account at https://twilio.com/try-twilio → buy a phone number (trial credit included).
- Used **only** for the voice call (not WhatsApp — WhatsApp is Meta direct).

### D. Supabase — data (you have credentials; current ones in `.env.local` are dead)
- New project → run migrations → paste URL + anon key + service_role key into `.env.local`.

### E. Dev plumbing
- Webhooks (Meta + ElevenLabs) need a **public HTTPS URL**. In dev use **ngrok**; in prod use the **Vercel** URL.

---

## 4. Compliance / cost notes (read before production)
- **Opt-in is mandatory.** Meta requires prior user consent before you message someone on WhatsApp. The company must collect dealer opt-in (e.g. at onboarding). Build this into dealer import.
- **WhatsApp pricing** is per **24-hour conversation**, by category (utility / marketing / service), at India rates. The test number is free for development.
- **Template approval** + **business verification** are the two things with real-world lead time — start them early.
- **ElevenLabs**: per-minute conversational cost. **Twilio**: per-minute call + number rental.

---

## 5. Data model changes (Supabase)

Existing schema already has: companies, managers, dealers, products, documents, document_chunks,
training_modules, training_campaigns, dealer_assignments, training_sessions, certificates.

Add / adjust:
- `dealers`: add `whatsapp_opt_in BOOLEAN`, `whatsapp_id` (wa phone).
- `mcq_tests`: `module_id`, `questions JSONB` (each: prompt, options[], correct_index, topic).
- `mcq_responses`: `assignment_id`, `dealer_id`, `question_index`, `selected_index`, `is_correct`, `answered_at`.
- `calls`: `assignment_id`, `dealer_id`, `provider_call_id`, `status`, `duration_s`, `transcript`, `recording_url`.
- `whatsapp_messages`: `dealer_id`, `direction`, `wa_message_id`, `type`, `payload JSONB`, `status`.
- `dealer_assignments`: add channel-state columns (`invite_sent_at`, `call_status`, `test_status`, `test_score`).

---

## 6. Backend pieces (Next.js API routes)
- `GET/POST /api/whatsapp/webhook` — Meta webhook: GET verifies (verify token), POST handles inbound msgs + button replies + delivery receipts.
- `POST /api/whatsapp/send` — helper: send template / text / document / interactive (buttons & list).
- `POST /api/calls/start` — start an ElevenLabs outbound call (Twilio) with dynamic vars (dealer name, product, language).
- `POST /api/calls/webhook` — ElevenLabs post-call webhook: mark call done, store transcript, trigger MCQ.
- `POST /api/training/generate` — (extend) also generate the **MCQ set** from the PDF.
- `POST /api/campaigns/launch` — (extend) per targeted dealer: send WA invite → start call.
- keep: documents upload/process, certificates.

Modular boundaries so the WhatsApp layer (Meta) and the voice layer (ElevenLabs/Twilio) can each be swapped.

---

## 7. Build phases

| Phase | Deliverable | Needs from you |
|------|-------------|----------------|
| **1. Foundation** | New Supabase wired in + schema migration + dashboard **PDF upload** + LLM generates **training script + MCQ set** from the PDF | Supabase URL + keys |
| **2. WhatsApp messaging** | Meta webhook (verify + receive), send helper, deliver **MCQ test** as interactive messages, **score** replies, log to Supabase. Test on Meta test number. | Meta app + test number, ngrok |
| **3. Voice call** | ElevenLabs agent (PDF knowledge base, Hindi) + Twilio outbound + post-call webhook → completion + transcript | ElevenLabs (paid), Twilio number |
| **4. Orchestration** | Campaign launch → invite + call + test, full status tracking on `dealer_assignments` | — |
| **5. Dashboard + polish** | Per-company completion/score views, weak-topic analytics, certificate over WhatsApp, opt-in capture | — |

**Phase 1 needs only Supabase** — I can start it the moment you paste fresh credentials. Phases 2–3 I can scaffold (webhook handlers, send helpers, call triggers) with stubs now, then flip to live when your Meta/ElevenLabs/Twilio accounts are ready.

---

## 9. Build status (implemented)

Integration layer is built, typechecks clean, and routes are verified serving:
- `supabase/migrations/004_whatsapp_calls_mcq.sql` + merged into `SETUP_DATABASE.sql` (one-paste schema).
- `src/lib/config.ts` — central defaults + `isConfigured()` so demo placeholders degrade gracefully.
- `src/lib/whatsapp/client.ts` — Meta Cloud API: text, document, template, interactive **list** (MCQ) + buttons.
- `src/app/api/whatsapp/webhook/route.ts` — Meta verify (GET) + inbound handler (GET verify ✓, MCQ list replies → scoring, opt-in keywords).
- `src/lib/mcq.ts` — Groq MCQ generation, one-question-at-a-time delivery, scoring + pass/fail.
- `src/lib/elevenlabs/client.ts` — outbound call via ElevenLabs↔Twilio.
- `src/app/api/calls/start/route.ts` — dial a dealer; `src/app/api/calls/webhook/route.ts` — post-call → store transcript → send MCQ test.
- `src/app/api/training/generate-mcq/route.ts` — generate/regenerate a module's MCQ test.
- `src/app/api/campaigns/launch/route.ts` — extended: on launch, ensure MCQ exists + send invite + place call per dealer (skips gracefully when WhatsApp/ElevenLabs unconfigured).

**Remaining to light it up:** run `SETUP_DATABASE.sql` + seed (below). Then dashboard buttons for "Generate MCQ" and a real ElevenLabs agent / Meta number when you provision them.

## 10. Security — status & pre-production gate

**Fixed now:**
- ✅ **Webhook signature verification** on both public webhooks. WhatsApp checks `X-Hub-Signature-256`
  (HMAC-SHA256 with `META_APP_SECRET`); ElevenLabs checks `ElevenLabs-Signature` (HMAC with
  `ELEVENLABS_WEBHOOK_SECRET`). Enforced (reject 403/401) once the secret is real; skipped-with-warning
  while the secret is a demo placeholder so local testing works. See `src/lib/webhook-verify.ts`.

**MUST FIX before production (deferred only because the app is in intentional demo/no-auth mode):**
- ⛔ **IDOR / service-role bypass** in `campaigns/launch`, `calls/start`, `training/generate-mcq`.
  They trust `companyId`/`moduleId`/`assignmentId` from the request body and use the service-role
  client (bypassing RLS). Today there is **no manager session** to authorize against because login is
  bypassed (`NEXT_PUBLIC_DEMO_MODE=true`, at the user's request). When real manager auth is wired:
  authenticate via the Supabase **session** client, load the manager row for `auth.uid()`, derive
  `company_id`/`created_by` from it (never from the body), and verify the target row's `company_id`
  matches before any privileged write. Use the service-role client only for the specific writes that
  need it, after authorization passes.

> Net: these endpoints are safe to expose **only** on localhost/demo right now. Do not deploy publicly
> until manager auth + tenant checks are in place.

## 8. What I need from you to start

1. **Fresh Supabase** project URL + anon key + service_role key (current ones are dead) → unblocks Phase 1.
2. Confirm defaults: primary language **Hindi**, **pass mark** (e.g. 60%), **number of MCQs** (e.g. 5), MCQ format **list (4 options)** vs **buttons (≤3)**.
3. Then, in parallel, start the **Meta Business + Developer app** and **ElevenLabs** signups (steps in §3) — these have lead time.
