// MCQ test: generation (Groq), WhatsApp delivery (one question at a time), and scoring.
// Each MCQ test belongs to a training_module. Defaults: 5 questions, 4 options, 60% pass.

import Groq from "groq-sdk";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { sendInteractiveList, sendText } from "@/lib/whatsapp/client";
import { TRAINING_DEFAULTS } from "@/lib/config";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const LETTERS = ["A", "B", "C", "D", "E", "F"];

export type McqQuestion = {
  prompt: string;
  options: string[];
  correct_index: number;
  topic?: string;
};

/** Normalize an Indian number to WhatsApp wa_id form (digits only, with country code). */
export function toWaId(raw: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`; // assume India if bare 10-digit
  return digits;
}

/** Generate a 5-question MCQ test from a module's training outline and store it. */
export async function generateMcqTest(moduleId: string) {
  const supabase = await createServiceRoleClient();

  const { data: module } = await supabase
    .from("training_modules")
    .select("*, products(*)")
    .eq("id", moduleId)
    .single();

  if (!module) throw new Error("Module not found");

  const outline = JSON.stringify(module.training_outline).slice(0, 30000);
  const langLabel = module.language === "en" ? "English" : "Hindi/Hinglish";
  const n = TRAINING_DEFAULTS.mcqCount;

  const prompt = `You are creating a ${n}-question multiple-choice quiz for dealers who just completed a voice training about "${module.products?.name || module.title}".
LANGUAGE: ${langLabel}. Keep questions simple — the audience is small-town shopkeepers.

TRAINING CONTENT:
${outline}

Create exactly ${n} scenario-based MCQs. Each has exactly ${TRAINING_DEFAULTS.mcqOptionCount} options, ONE correct.
Make options short (ideally under 60 characters) so they fit a WhatsApp list.

RESPOND WITH ONLY VALID JSON (no markdown, no code fences):
{
  "questions": [
    { "prompt": "question text in ${langLabel}", "options": ["opt1","opt2","opt3","opt4"], "correct_index": 0, "topic": "topic name" }
  ]
}`;

  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.6,
    max_tokens: 2048,
    response_format: { type: "json_object" },
  });

  const parsed = JSON.parse(completion.choices[0]?.message?.content || "{}");
  const questions: McqQuestion[] = (parsed.questions || []).slice(0, n);
  if (questions.length === 0) throw new Error("MCQ generation returned no questions");

  // Replace any existing test for this module
  await supabase.from("mcq_tests").delete().eq("module_id", moduleId);
  const { data: test, error } = await supabase
    .from("mcq_tests")
    .insert({
      module_id: moduleId,
      company_id: module.company_id,
      language: module.language,
      questions,
      total_questions: questions.length,
      pass_mark: TRAINING_DEFAULTS.passMark,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return test;
}

/** Fetch the stored MCQ test for a module (null if none generated yet). */
export async function getMcqTest(moduleId: string) {
  const supabase = await createServiceRoleClient();
  const { data } = await supabase
    .from("mcq_tests")
    .select("*")
    .eq("module_id", moduleId)
    .maybeSingle();
  return data;
}

// Row id encodes the answer: mcq:<assignmentId>:<questionIndex>:<optionIndex>
export function encodeAnswerId(assignmentId: string, q: number, opt: number) {
  return `mcq:${assignmentId}:${q}:${opt}`;
}
export function decodeAnswerId(id: string) {
  const m = id.match(/^mcq:([0-9a-f-]+):(\d+):(\d+)$/i);
  if (!m) return null;
  return { assignmentId: m[1], questionIndex: Number(m[2]), optionIndex: Number(m[3]) };
}

/** Recompute a campaign's roll-up stats from its assignments (called after each test finishes). */
async function updateCampaignAggregates(
  supabase: Awaited<ReturnType<typeof createServiceRoleClient>>,
  campaignId: string | null | undefined
) {
  if (!campaignId) return;
  const { data: rows } = await supabase
    .from("dealer_assignments")
    .select("status, score")
    .eq("campaign_id", campaignId);
  const all = rows ?? [];
  const completed = all.filter((r) => ["completed", "passed", "failed"].includes(r.status)).length;
  const passed = all.filter((r) => r.status === "passed").length;
  const scored = all.filter((r) => typeof r.score === "number");
  const avg = scored.length ? Math.round(scored.reduce((s, r) => s + (r.score ?? 0), 0) / scored.length) : 0;
  await supabase
    .from("training_campaigns")
    .update({ total_completed: completed, total_passed: passed, average_score: avg })
    .eq("id", campaignId);
}

async function loadTestForAssignment(assignmentId: string) {
  const supabase = await createServiceRoleClient();
  const { data: assignment } = await supabase
    .from("dealer_assignments")
    .select("*, dealers(*)")
    .eq("id", assignmentId)
    .single();
  if (!assignment) return null;

  const { data: test } = await supabase
    .from("mcq_tests")
    .select("*")
    .eq("module_id", assignment.module_id)
    .single();
  return { assignment, test, supabase };
}

/** Send a specific question to the dealer over WhatsApp as an interactive list. */
export async function sendQuestion(assignmentId: string, questionIndex: number) {
  const ctx = await loadTestForAssignment(assignmentId);
  if (!ctx?.test) throw new Error("No MCQ test for this assignment's module");
  const { assignment, test } = ctx;
  const questions: McqQuestion[] = test.questions || [];
  const q = questions[questionIndex];
  if (!q) throw new Error("Question index out of range");

  const to = toWaId(assignment.dealers?.whatsapp_id || assignment.dealers?.phone || "");
  const rows = q.options.slice(0, 4).map((opt, i) => ({
    id: encodeAnswerId(assignmentId, questionIndex, i),
    title: `${LETTERS[i]}. ${opt}`.slice(0, 24),
    description: opt.length > 21 ? opt.slice(0, 72) : undefined,
  }));

  return sendInteractiveList(
    to,
    q.prompt,
    "Jawab chunein",
    rows,
    `Sawaal ${questionIndex + 1}/${questions.length}`
  );
}

/** Send the first question and mark the test as started. */
export async function startTest(assignmentId: string) {
  const ctx = await loadTestForAssignment(assignmentId);
  if (!ctx) throw new Error("Assignment not found");
  await ctx.supabase
    .from("dealer_assignments")
    .update({ test_status: "in_progress" })
    .eq("id", assignmentId);
  return sendQuestion(assignmentId, 0);
}

/**
 * Record one answer, then either send the next question or finalize + score the test.
 * Returns { done, score?, passed? }.
 */
export async function recordAnswer(assignmentId: string, questionIndex: number, optionIndex: number) {
  const ctx = await loadTestForAssignment(assignmentId);
  if (!ctx?.test) throw new Error("No MCQ test");
  const { assignment, test, supabase } = ctx;
  const questions: McqQuestion[] = test.questions || [];
  const q = questions[questionIndex];
  const isCorrect = !!q && q.correct_index === optionIndex;

  await supabase.from("mcq_responses").upsert(
    {
      assignment_id: assignmentId,
      test_id: test.id,
      dealer_id: assignment.dealer_id,
      company_id: assignment.company_id,
      question_index: questionIndex,
      selected_index: optionIndex,
      is_correct: isCorrect,
    },
    { onConflict: "assignment_id,question_index" }
  );

  const next = questionIndex + 1;
  if (next < questions.length) {
    await sendQuestion(assignmentId, next);
    return { done: false };
  }

  // Finalize: score from all recorded responses
  const { data: responses } = await supabase
    .from("mcq_responses")
    .select("is_correct")
    .eq("assignment_id", assignmentId);
  const correct = (responses || []).filter((r) => r.is_correct).length;
  const score = Math.round((correct / questions.length) * 100);
  const passed = score >= (test.pass_mark ?? TRAINING_DEFAULTS.passMark);

  await supabase
    .from("dealer_assignments")
    .update({
      test_status: "completed",
      test_score: score,
      score,
      status: passed ? "passed" : "failed",
      completed_at: new Date().toISOString(),
    })
    .eq("id", assignmentId);

  // Roll the result up into the campaign's live stats.
  await updateCampaignAggregates(supabase, assignment.campaign_id);

  const to = toWaId(assignment.dealers?.whatsapp_id || assignment.dealers?.phone || "");
  const msg = passed
    ? `Shabaash! 🎉 Aapne ${correct}/${questions.length} sahi jawab diye (${score}%). Aap pass ho gaye! Certificate bheja ja raha hai.`
    : `Aapne ${correct}/${questions.length} sahi jawab diye (${score}%). Thoda aur practice karein — dobara koshish kar sakte hain.`;
  await sendText(to, msg);

  return { done: true, score, passed };
}
