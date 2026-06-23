import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Simple keyword-based retrieval since we're not using embeddings
async function getRelevantContext(
  supabase: Awaited<ReturnType<typeof createServiceRoleClient>>,
  query: string,
  companyId: string,
  productId: string,
  maxChars = 3000
) {
  try {
    const { data: chunks } = await supabase
      .from("document_chunks")
      .select("chunk_text")
      .eq("company_id", companyId)
      .eq("product_id", productId)
      .limit(20);

    if (!chunks || chunks.length === 0) return "";

    // Simple keyword matching: score each chunk by how many query words appear in it
    const queryWords = query.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const scored = chunks.map((c) => {
      const text = c.chunk_text.toLowerCase();
      const score = queryWords.reduce((acc, w) => acc + (text.includes(w) ? 1 : 0), 0);
      return { text: c.chunk_text, score };
    });

    // Take top-scoring chunks, fallback to first chunks if no matches
    scored.sort((a, b) => b.score - a.score);
    const top = scored.filter((s) => s.score > 0).slice(0, 3);
    const selected = top.length > 0 ? top : scored.slice(0, 2);

    let context = "";
    for (const chunk of selected) {
      if (context.length + chunk.text.length > maxChars) break;
      context += chunk.text + "\n\n";
    }
    return context;
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  try {
    const { sessionId, dealerMessage } = await req.json();
    const supabase = await createServiceRoleClient();

    // Get session with all related data
    const { data: session } = await supabase
      .from("training_sessions")
      .select(`
        *,
        dealer_assignments(*, dealers(*)),
        training_modules(*, products(*), companies:company_id(*))
      `)
      .eq("id", sessionId)
      .single();

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const module = session.training_modules;
    const dealer = session.dealer_assignments?.dealers;
    const product = module?.products;
    const company = module?.companies;
    const outline = module?.training_outline;

    // Retrieve relevant context via simple keyword search
    const ragContext = dealerMessage
      ? await getRelevantContext(supabase, dealerMessage, session.company_id, module?.product_id || "")
      : "";

    // Build conversation history (last 10 messages)
    const recentMessages = (session.messages || []).slice(-10);
    const conversationHistory = recentMessages
      .map((m: { role: string; content: string }) => `${m.role === "ai" ? "AI Trainer" : "Dealer"}: ${m.content}`)
      .join("\n");

    const systemPrompt = `You are a friendly product trainer for ${company?.name || "the company"}.
You are training a dealer named ${dealer?.full_name || "dealer"} from ${dealer?.city || "India"}, ${dealer?.state || ""}.
The dealer speaks ${session.language_used === "hi" ? "Hindi/Hinglish" : "English"}.

PRODUCT: ${product?.name || "Product"}
TRAINING OUTLINE: ${JSON.stringify(outline)}

CURRENT STATE:
- Phase: ${session.current_phase}
- Current topic: ${session.current_topic_index} of ${module?.total_topics || 0}
- Questions asked: ${session.questions_asked} of ${module?.total_questions || 0}
- Correct so far: ${session.correct_answers}

${ragContext ? `RELEVANT PRODUCT INFO:\n${ragContext}\n` : ""}

CONVERSATION SO FAR:
${conversationHistory}

DEALER'S LATEST MESSAGE: "${dealerMessage || "(Starting training)"}"

RESPOND AS THE TRAINER. RULES:
1. Keep responses under 3 sentences (this is voice, not text)
2. Speak in ${session.language_used === "hi" ? "Hindi/Hinglish" : "English"} naturally
3. If dealer answered correctly: confirm briefly ("Bilkul sahi!") and move on
4. If dealer answered wrong: explain correct answer simply, then move to next
5. If dealer answered partially: acknowledge what's right, add what's missing
6. Be encouraging: "Bahut achha!" when they get it right
7. After teaching a topic, ask a scenario question
8. Use real-world examples from shops
9. If in quiz phase: ask questions faster, just evaluate, don't re-teach
10. NEVER repeat the same question twice

RESPOND IN THIS EXACT JSON FORMAT (no markdown, no code fences):
{
  "message": "Your spoken response in Hindi/Hinglish",
  "evaluation": {
    "was_question_asked": false,
    "dealer_answer_correct": null,
    "score_for_answer": null,
    "topic": "current topic name",
    "feedback_note": "internal note"
  },
  "next_state": {
    "phase": "teaching",
    "topic_index": 0,
    "questions_asked": 0,
    "correct_answers": 0,
    "is_complete": false
  }
}`;

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: systemPrompt }],
      temperature: 0.7,
      max_tokens: 1024,
      response_format: { type: "json_object" },
    });

    const responseText = completion.choices[0]?.message?.content || "";
    const aiResponse = JSON.parse(responseText);
    const now = new Date().toISOString();

    // Build updated messages array
    const updatedMessages = [...(session.messages || [])];

    if (dealerMessage) {
      updatedMessages.push({
        role: "dealer",
        content: dealerMessage,
        timestamp: now,
      });
    }

    updatedMessages.push({
      role: "ai",
      content: aiResponse.message,
      timestamp: now,
    });

    // Update topic scores
    const topicScores = { ...(session.topic_scores || {}) };
    if (aiResponse.evaluation?.topic && aiResponse.evaluation?.was_question_asked) {
      const topic = aiResponse.evaluation.topic;
      if (!topicScores[topic]) {
        topicScores[topic] = { asked: 0, correct: 0, score: 0 };
      }
      topicScores[topic].asked += 1;
      if (aiResponse.evaluation.dealer_answer_correct === true) {
        topicScores[topic].correct += 1;
      } else if (aiResponse.evaluation.dealer_answer_correct === "partial") {
        topicScores[topic].correct += 0.5;
      }
      topicScores[topic].score = Math.round(
        (topicScores[topic].correct / topicScores[topic].asked) * 100
      );
    }

    // Calculate final score if complete
    let finalScore: number | null = null;
    const weakTopics: string[] = [];
    const strongTopics: string[] = [];

    if (aiResponse.next_state.is_complete) {
      const totalAsked = aiResponse.next_state.questions_asked || session.questions_asked;
      const totalCorrect = aiResponse.next_state.correct_answers || session.correct_answers;
      finalScore = totalAsked > 0 ? Math.round((totalCorrect / totalAsked) * 100) : 0;

      for (const [topic, scores] of Object.entries(topicScores)) {
        const s = scores as { score: number };
        if (s.score >= 70) strongTopics.push(topic);
        else if (s.score < 50) weakTopics.push(topic);
      }
    }

    // Update session
    await supabase.from("training_sessions").update({
      current_topic_index: aiResponse.next_state.topic_index,
      current_phase: aiResponse.next_state.is_complete ? "completed" : aiResponse.next_state.phase,
      messages: updatedMessages,
      topic_scores: topicScores,
      questions_asked: aiResponse.next_state.questions_asked,
      correct_answers: aiResponse.next_state.correct_answers,
      final_score: finalScore,
      completed_at: aiResponse.next_state.is_complete ? now : null,
      weak_topics: weakTopics.length > 0 ? weakTopics : null,
      strong_topics: strongTopics.length > 0 ? strongTopics : null,
      duration_seconds: aiResponse.next_state.is_complete
        ? Math.floor((Date.now() - new Date(session.started_at).getTime()) / 1000)
        : null,
    }).eq("id", sessionId);

    // Update assignment if complete
    if (aiResponse.next_state.is_complete && finalScore !== null) {
      const passed = finalScore >= (module?.passing_score || 60);
      await supabase.from("dealer_assignments").update({
        status: passed ? "passed" : "failed",
        completed_at: now,
        score: finalScore,
      }).eq("id", session.assignment_id);

      // Try to update dealer stats (function may not exist in simplified schema)
      await supabase.rpc("update_dealer_stats", {
        p_dealer_id: session.dealer_id,
        p_score: finalScore,
      }).then(() => {}, () => {});
    }

    return NextResponse.json({
      success: true,
      message: aiResponse.message,
      evaluation: aiResponse.evaluation,
      next_state: aiResponse.next_state,
      final_score: finalScore,
      is_complete: aiResponse.next_state.is_complete,
    });
  } catch (error) {
    console.error("Training chat error:", error);
    const message = error instanceof Error ? error.message : "Chat processing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
