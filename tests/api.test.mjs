// Integration tests for every DealerGuru API endpoint.
// Runs against a live dev server (default http://localhost:3000) with real Supabase data.
//
//   1. Start the app:  npm run dev
//   2. Run tests:      npm test
//
// These hit the real database + Groq, so they take ~30-60s (LLM calls).

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const BASE = process.env.BASE_URL || env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// Service-role client for DB-level assertions + cleanup of test artifacts.
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const TEST_PREFIX = "TEST::"; // test campaigns are tagged so teardown can find them

async function deleteTestCampaigns() {
  // Remove campaigns this suite created (and legacy ones), plus their assignments.
  // Match test-tagged campaigns. Avoid parentheses in the filter value — they
  // collide with PostgREST .or() grouping syntax.
  const { data: camps } = await sb
    .from("training_campaigns")
    .select("id")
    .or(`title.like.${TEST_PREFIX}%,title.ilike.Test Campaign%`);
  for (const c of camps ?? []) {
    await sb.from("dealer_assignments").delete().eq("campaign_id", c.id);
    await sb.from("training_campaigns").delete().eq("id", c.id);
  }
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, json, text };
}

// Shared IDs discovered during the run.
const ctx = {};

before(async () => {
  // Seed is idempotent (upserts) — guarantees data exists.
  const seed = await req("/api/seed", { method: "POST" });
  assert.equal(seed.status, 200, `seed failed: ${seed.text}`);

  const products = await req("/api/products");
  ctx.product = products.json.products.find((p) => p.name === "SmartCare Damp Proof") || products.json.products[0];
  assert.ok(ctx.product, "no products after seed");

  const modules = await req("/api/training");
  ctx.module = modules.json.modules[0];
  assert.ok(ctx.module, "no training modules after seed");

  // Start clean so campaign-count assertions are deterministic.
  await deleteTestCampaigns();
});

after(async () => {
  // Remove campaigns/assignments created during this run.
  await deleteTestCampaigns();
});

test("GET /api/dashboard returns counts", async () => {
  const r = await req("/api/dashboard");
  assert.equal(r.status, 200);
  assert.ok(r.json.counts.products >= 6, "expected >=6 products");
  assert.ok(r.json.counts.dealers >= 50, "expected >=50 dealers");
});

test("GET /api/companies lists companies with per-company counts", async () => {
  const r = await req("/api/companies");
  assert.equal(r.status, 200);
  assert.ok(r.json.companies.length >= 2);
  const c = r.json.companies[0];
  assert.ok("product_count" in c && "dealer_count" in c && "module_count" in c && "campaign_count" in c);
  ctx.companyId = ctx.product.company_id;
});

test("company scoping isolates data per company", async () => {
  // Asian Paints (seeded with 50 dealers) vs the other company (0 dealers).
  const companies = (await req("/api/companies")).json.companies;
  const ap = companies.find((c) => c.name === "Asian Paints");
  const other = companies.find((c) => c.name !== "Asian Paints");
  assert.ok(ap && other);

  const apProducts = (await req(`/api/products?companyId=${ap.id}`)).json.products;
  const otherProducts = (await req(`/api/products?companyId=${other.id}`)).json.products;
  // Every returned product belongs to the requested company.
  assert.ok(apProducts.every((p) => p.company_id === ap.id));
  assert.ok(otherProducts.every((p) => p.company_id === other.id));

  const apDash = (await req(`/api/dashboard?companyId=${ap.id}`)).json;
  const otherDash = (await req(`/api/dashboard?companyId=${other.id}`)).json;
  assert.equal(apDash.counts.companies, 1, "scoped company count should be 1");
  assert.ok(apDash.counts.dealers >= 50, "Asian Paints has the seeded dealers");
  assert.equal(otherDash.counts.dealers, 0, "the other company has no dealers");
});

test("GET /api/campaigns is scoped by company", async () => {
  const r = await req(`/api/campaigns?companyId=${ctx.product.company_id}`);
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.json.campaigns));
  assert.ok(r.json.campaigns.every((c) => c.company_id === ctx.product.company_id));
});

test("GET /api/products lists products", async () => {
  const r = await req("/api/products");
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.json.products) && r.json.products.length >= 6);
});

test("GET /api/products/[id] returns product + documents + modules", async () => {
  const r = await req(`/api/products/${ctx.product.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.product.id, ctx.product.id);
  assert.ok(Array.isArray(r.json.documents));
  assert.ok(Array.isArray(r.json.modules));
});

test("GET /api/products/[id] 404 for unknown id", async () => {
  const r = await req("/api/products/00000000-0000-0000-0000-000000000000");
  assert.equal(r.status, 404);
});

test("GET /api/dealers lists 50 dealers", async () => {
  const r = await req("/api/dealers");
  assert.equal(r.status, 200);
  assert.ok(r.json.dealers.length >= 50);
});

test("GET /api/training lists modules", async () => {
  const r = await req("/api/training");
  assert.equal(r.status, 200);
  assert.ok(r.json.modules.length >= 1);
});

test("GET /api/training/[id] returns the module outline", async () => {
  const r = await req(`/api/training/${ctx.module.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.module.id, ctx.module.id);
  assert.ok(r.json.module.training_outline?.topics?.length > 0);
});

test("POST /api/documents/upload stores a document, then processing makes it ready", async () => {
  const fd = new FormData();
  const content = "SmartCare Damp Proof: 5 litre covers 50 sq ft, 10 year warranty, anti-fungal. MRP 350-2500. Beats Dr Fixit on coverage.";
  fd.append("file", new Blob([content], { type: "text/plain" }), "test-doc.txt");
  fd.append("productId", ctx.product.id);
  fd.append("companyId", ctx.product.company_id);

  const up = await req("/api/documents/upload", { method: "POST", body: fd });
  assert.equal(up.status, 200, `upload failed: ${up.text}`);
  assert.ok(up.json.document?.id);
  ctx.documentId = up.json.document.id;

  // Processing is auto-triggered server-side; poll the product detail until ready.
  let ready = false;
  for (let i = 0; i < 12 && !ready; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const det = await req(`/api/products/${ctx.product.id}`);
    const doc = det.json.documents.find((d) => d.id === ctx.documentId);
    if (doc?.status === "ready") ready = true;
    if (doc?.status === "error") assert.fail("document processing errored");
  }
  assert.ok(ready, "document never reached 'ready' status");
});

test("PDF upload extracts text and reaches 'ready' (regression: pdf-parse v2)", async () => {
  // Minimal one-page PDF with real text content.
  const pdf =
    "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n" +
    "4 0 obj<</Length 120>>stream\nBT /F1 12 Tf 20 160 Td (Vikreta Waterproof Pro covers 60 sq ft per litre.) Tj " +
    "0 -20 Td (12 year warranty, anti-fungal, MRP 400 to 3000.) Tj ET\nendstream endobj\n" +
    "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\nxref\n0 6\ntrailer<</Root 1 0 R/Size 6>>\nstartxref\n0\n%%EOF";
  const fd = new FormData();
  fd.append("file", new Blob([new TextEncoder().encode(pdf)], { type: "application/pdf" }), "regression.pdf");
  fd.append("productId", ctx.product.id);
  fd.append("companyId", ctx.product.company_id);

  const up = await req("/api/documents/upload", { method: "POST", body: fd });
  assert.equal(up.status, 200, `pdf upload failed: ${up.text}`);
  const pdfDocId = up.json.document.id;

  let ready = false;
  for (let i = 0; i < 12 && !ready; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const det = await req(`/api/products/${ctx.product.id}`);
    const doc = det.json.documents.find((d) => d.id === pdfDocId);
    if (doc?.status === "ready") ready = true;
    if (doc?.status === "error") assert.fail("PDF processing errored (pdf-parse not working)");
  }
  assert.ok(ready, "PDF never reached 'ready' — extraction is broken");

  // Confirm extracted text was actually persisted.
  const { data: doc } = await sb.from("documents").select("raw_text").eq("id", pdfDocId).single();
  assert.ok((doc?.raw_text || "").toLowerCase().includes("waterproof"), "extracted PDF text not stored");
});

test("POST /api/training/generate builds a module from the uploaded doc", async () => {
  const r = await req("/api/training/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: ctx.product.id, documentIds: [ctx.documentId], language: "hi" }),
  });
  assert.equal(r.status, 200, `generate failed: ${r.text}`);
  assert.ok(r.json.module?.id);
  assert.ok(r.json.module.training_outline.topics.length > 0);
  ctx.generatedModuleId = r.json.module.id;
});

test("POST /api/training/generate-mcq creates a 5-question test", async () => {
  const r = await req("/api/training/generate-mcq", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ moduleId: ctx.generatedModuleId || ctx.module.id }),
  });
  assert.equal(r.status, 200, `generate-mcq failed: ${r.text}`);
  assert.ok(r.json.test.questions.length > 0);
  for (const q of r.json.test.questions) {
    assert.ok(q.options.length >= 2, "each MCQ needs >=2 options");
    assert.ok(q.correct_index >= 0 && q.correct_index < q.options.length);
  }
});

test("GET /api/training/generate-mcq loads the stored test", async () => {
  const id = ctx.generatedModuleId || ctx.module.id;
  const r = await req(`/api/training/generate-mcq?moduleId=${id}`);
  assert.equal(r.status, 200);
  assert.ok(r.json.test?.questions?.length > 0);
});

test("flow feature: end-to-end chain persisted in the database", async () => {
  // Verifies the uploaded doc was chunked, the module was stored, and an MCQ test exists.
  const { count: chunks } = await sb
    .from("document_chunks")
    .select("*", { count: "exact", head: true })
    .eq("document_id", ctx.documentId);
  assert.ok(chunks > 0, "processing should have created document_chunks");

  const { data: mod } = await sb
    .from("training_modules")
    .select("training_outline, total_questions")
    .eq("id", ctx.generatedModuleId)
    .single();
  assert.ok(mod?.training_outline?.topics?.length > 0, "generated module persisted with topics");

  const { data: mcq } = await sb
    .from("mcq_tests")
    .select("questions, pass_mark")
    .eq("module_id", ctx.generatedModuleId)
    .maybeSingle();
  assert.ok(mcq?.questions?.length > 0, "MCQ test persisted for the generated module");
  assert.equal(mcq.pass_mark, 60, "default 60% pass mark");
});

test("GET /api/whatsapp/webhook verifies with the correct token", async () => {
  const token = env.META_VERIFY_TOKEN;
  const r = await req(`/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(token)}&hub.challenge=ping123`);
  assert.equal(r.status, 200);
  assert.equal(r.text, "ping123");

  const bad = await req(`/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=WRONG&hub.challenge=ping123`);
  assert.equal(bad.status, 403);
});

test("POST /api/certificates/generate 404s for a non-existent session", async () => {
  const r = await req("/api/certificates/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: "00000000-0000-0000-0000-000000000000" }),
  });
  assert.equal(r.status, 404);
});

// ─── Campaign creation feature ───────────────────────────────────────────────

test("campaign launch: creates campaign + one assignment per targeted dealer", async () => {
  // Karnataka has 10 seeded dealers; the launch must create exactly that many assignments.
  const r = await req("/api/campaigns/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      moduleId: ctx.module.id,
      companyId: ctx.product.company_id,
      title: `${TEST_PREFIX}Karnataka launch`,
      targetStates: ["Karnataka"],
      deadline: "2026-12-31",
    }),
  });
  assert.equal(r.status, 200, `launch failed: ${r.text}`);
  assert.equal(r.json.success, true);
  assert.equal(r.json.whatsapp_configured, false, "whatsapp unconfigured (placeholders)");
  assert.equal(r.json.calls_configured, false, "calls unconfigured (placeholders)");
  assert.equal(r.json.mcq_ready, true, "an MCQ test must exist after launch");

  const expected = r.json.dealers_targeted;
  assert.equal(expected, 10, "Karnataka has 10 seeded dealers");
  assert.equal(r.json.campaign.total_dealers_targeted, expected);

  // DB-level: exactly `expected` assignments, all 'invited', linked to this campaign.
  const { data: assignments } = await sb
    .from("dealer_assignments")
    .select("status, campaign_id, module_id, company_id")
    .eq("campaign_id", r.json.campaign.id);
  assert.equal(assignments.length, expected, "one assignment per targeted dealer");
  assert.ok(assignments.every((a) => a.status === "invited"));
  assert.ok(assignments.every((a) => a.module_id === ctx.module.id));
  assert.ok(assignments.every((a) => a.company_id === ctx.product.company_id));
});

test("campaign launch: targeting a region with no dealers creates 0 assignments", async () => {
  const r = await req("/api/campaigns/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      moduleId: ctx.module.id,
      companyId: ctx.product.company_id,
      title: `${TEST_PREFIX}empty target`,
      targetStates: ["Nagaland"], // no seeded dealers here
      deadline: "2026-12-31",
    }),
  });
  assert.equal(r.status, 200, `launch failed: ${r.text}`);
  assert.equal(r.json.dealers_targeted, 0);
  const { count } = await sb
    .from("dealer_assignments")
    .select("*", { count: "exact", head: true })
    .eq("campaign_id", r.json.campaign.id);
  assert.equal(count, 0, "no assignments for an empty target");
});

test("training generation honours the English language option", async () => {
  const r = await req("/api/training/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: ctx.product.id, documentIds: [ctx.documentId], language: "en" }),
  });
  assert.equal(r.status, 200, `generate(en) failed: ${r.text}`);
  assert.equal(r.json.module.language, "en");
});

test("WhatsApp Q&A answers a dealer's question from their training material", async () => {
  // Ensure at least one dealer has an assignment to this module (launch creates them).
  await req("/api/campaigns/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ moduleId: ctx.module.id, companyId: ctx.product.company_id, title: `${TEST_PREFIX}qa-setup`, targetStates: ["Karnataka"] }),
  });
  const { data: asg } = await sb.from("dealer_assignments").select("dealer_id").eq("module_id", ctx.module.id).limit(1).maybeSingle();
  assert.ok(asg, "need an assignment for the Q&A test");
  const { data: dealer } = await sb.from("dealers").select("phone").eq("id", asg.dealer_id).single();

  const r = await req("/api/whatsapp/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone: dealer.phone, question: "How much area does it cover and what is the warranty?" }),
  });
  assert.equal(r.status, 200, `ask failed: ${r.text}`);
  assert.equal(r.json.answered, true);
  assert.ok((r.json.answer || "").length > 5, "expected a non-empty grounded answer");
});

test("completing the MCQ via the webhook updates campaign aggregates", async () => {
  const launch = await req("/api/campaigns/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ moduleId: ctx.module.id, companyId: ctx.product.company_id, title: `${TEST_PREFIX}aggregates`, targetStates: ["Karnataka"] }),
  });
  const campaignId = launch.json.campaign.id;
  const { data: asgs } = await sb.from("dealer_assignments").select("id").eq("campaign_id", campaignId).limit(1);
  const assignmentId = asgs[0].id;

  const mcq = await req(`/api/training/generate-mcq?moduleId=${ctx.module.id}`);
  const questions = mcq.json.test.questions;

  // Answer every question correctly via synthetic inbound WhatsApp list replies.
  for (let q = 0; q < questions.length; q++) {
    const opt = questions[q].correct_index;
    const payload = {
      entry: [{ changes: [{ value: { messages: [{
        from: "919999900000", id: `mcq-msg-${q}`, type: "interactive",
        interactive: { type: "list_reply", list_reply: { id: `mcq:${assignmentId}:${q}:${opt}`, title: "ans" } },
      }] } }] }],
    };
    const r = await req("/api/whatsapp/webhook", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    assert.equal(r.status, 200, `webhook answer ${q} failed: ${r.text}`);
  }

  const { data: asg } = await sb.from("dealer_assignments").select("status, test_status, score").eq("id", assignmentId).single();
  assert.equal(asg.test_status, "completed", "assignment should be completed");
  assert.equal(asg.status, "passed", "all-correct answers should pass");

  const { data: camp } = await sb.from("training_campaigns").select("total_completed, total_passed, average_score").eq("id", campaignId).single();
  assert.ok(camp.total_completed >= 1, "campaign total_completed should update");
  assert.ok(camp.total_passed >= 1, "campaign total_passed should update");
  assert.ok(camp.average_score > 0, "campaign average_score should update");
});

test("GET /api/dealers/summary returns call/test status counts", async () => {
  const r = await req(`/api/dealers/summary?companyId=${ctx.product.company_id}`);
  assert.equal(r.status, 200);
  for (const k of ["assigned", "callReceived", "callPending", "testCompleted", "passed", "failed"]) {
    assert.ok(typeof r.json[k] === "number", `summary missing ${k}`);
  }
});

test("campaign launch: new campaign is visible in the company-scoped list", async () => {
  const title = `${TEST_PREFIX}visible-check`;
  const launch = await req("/api/campaigns/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      moduleId: ctx.module.id,
      companyId: ctx.product.company_id,
      title,
      targetStates: ["Karnataka"],
    }),
  });
  assert.equal(launch.status, 200);

  const list = await req(`/api/campaigns?companyId=${ctx.product.company_id}`);
  assert.equal(list.status, 200);
  const found = list.json.campaigns.find((c) => c.id === launch.json.campaign.id);
  assert.ok(found, "launched campaign should appear in the scoped campaigns list");
  assert.equal(found.title, title);
});
