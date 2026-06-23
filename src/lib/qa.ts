// WhatsApp Q&A over a dealer's training material.
// When a dealer sends a free-text question on WhatsApp, we find the product they're
// training on, keyword-retrieve the most relevant document chunks, and have Groq answer
// grounded in that material — in the dealer's language. Each question is logged + flagged.

import Groq from "groq-sdk";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { toWaId } from "@/lib/mcq";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const LANG_LABEL: Record<string, string> = {
  hi: "Hindi/Hinglish", en: "English", hinglish: "Hindi/Hinglish",
};

/** Simple keyword overlap score between a question and a chunk. */
function scoreChunk(question: string, chunk: string): number {
  const qWords = new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
  if (qWords.size === 0) return 0;
  const cWords = chunk.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  let hits = 0;
  for (const w of cWords) if (qWords.has(w)) hits++;
  return hits;
}

type QAResult = {
  answered: boolean;
  answer?: string;
  to?: string;
  reason?: string;
};

/**
 * Answer a dealer's free-text training question from their material.
 * `waId` is the dealer's WhatsApp id / phone (digits). Returns the answer text;
 * the caller (webhook or simulator) is responsible for actually sending it.
 */
export async function answerDealerQuestion(waId: string, question: string): Promise<QAResult> {
  const supabase = await createServiceRoleClient();
  const id = toWaId(waId);

  // 1. Identify the dealer.
  const { data: dealer } = await supabase
    .from("dealers")
    .select("id, company_id, full_name, preferred_language, whatsapp_id, phone")
    .or(`whatsapp_id.eq.${id},phone.eq.${id},phone.eq.+${id}`)
    .maybeSingle();
  if (!dealer) return { answered: false, reason: "dealer-not-found" };

  // 2. Find the product they're training on (latest assignment → module → product).
  const { data: assignment } = await supabase
    .from("dealer_assignments")
    .select("id, module_id, training_modules(product_id, language, training_outline)")
    .eq("dealer_id", dealer.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const tm = assignment?.training_modules as unknown;
  const moduleRow = (Array.isArray(tm) ? tm[0] : tm) as
    | { product_id: string | null; language: string | null; training_outline: unknown }
    | null
    | undefined;
  const productId = moduleRow?.product_id ?? null;
  const lang = dealer.preferred_language || moduleRow?.language || "hi";

  // 3. Retrieve the most relevant document chunks (fallback to the outline text).
  let context = "";
  if (productId) {
    const { data: chunks } = await supabase
      .from("document_chunks")
      .select("chunk_text")
      .eq("product_id", productId)
      .limit(60);
    const ranked = (chunks ?? [])
      .map((c) => ({ t: c.chunk_text as string, s: scoreChunk(question, c.chunk_text as string) }))
      .sort((a, b) => b.s - a.s)
      .filter((c) => c.s > 0)
      .slice(0, 3);
    context = ranked.map((c) => c.t).join("\n---\n");
  }
  if (!context && moduleRow?.training_outline) {
    context = JSON.stringify(moduleRow.training_outline).slice(0, 6000);
  }

  // 4. Log + flag the question for the dashboard.
  await supabase.from("whatsapp_messages").insert({
    dealer_id: dealer.id,
    company_id: dealer.company_id,
    assignment_id: assignment?.id ?? null,
    direction: "inbound",
    type: "question",
    payload: { question, flagged: true },
  });

  // 5. Answer, grounded in the material.
  const langLabel = LANG_LABEL[lang] || "Hindi/Hinglish";
  if (!context) {
    return {
      answered: true,
      to: id,
      answer:
        lang === "en"
          ? "I don't have the training material for your question yet. Please complete your assigned training first."
          : "Abhi is sawaal ke liye training material available nahi hai. Pehle apni training complete karein.",
    };
  }

  const prompt = `You are a helpful product trainer answering a dealer's WhatsApp question.
LANGUAGE: ${langLabel}. Keep it short (2-4 sentences), simple, for a small-town shopkeeper.
Answer ONLY from the TRAINING MATERIAL below. If it doesn't contain the answer, say you'll
flag it for their trainer.

TRAINING MATERIAL:
${context}

DEALER QUESTION: ${question}

ANSWER (in ${langLabel}):`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      max_tokens: 400,
    });
    const answer = completion.choices[0]?.message?.content?.trim() || "";
    return { answered: true, to: id, answer };
  } catch {
    return {
      answered: true,
      to: id,
      answer:
        lang === "en"
          ? "Sorry, I couldn't answer right now. I've flagged your question for your trainer."
          : "Maaf kijiye, abhi jawab nahi de paya. Aapka sawaal trainer ko bhej diya hai.",
    };
  }
}
