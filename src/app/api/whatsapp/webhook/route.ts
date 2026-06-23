// Meta WhatsApp Cloud API webhook.
//   GET  — Meta verification handshake (hub.challenge).
//   POST — inbound events: dealer replies (MCQ list selections), opt-ins, delivery statuses.
//
// Configure this URL in the Meta app dashboard (WhatsApp > Configuration), with
// META_VERIFY_TOKEN as the verify token. In dev, expose localhost via ngrok.

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { META } from "@/lib/config";
import { decodeAnswerId, recordAnswer } from "@/lib/mcq";
import { sendText } from "@/lib/whatsapp/client";
import { answerDealerQuestion } from "@/lib/qa";
import { verifyMetaSignature } from "@/lib/webhook-verify";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");

  if (mode === "subscribe" && token && token === META.verifyToken) {
    return new NextResponse(challenge || "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

type WaMessage = {
  from: string;
  id: string;
  type: string;
  text?: { body: string };
  interactive?: {
    type: string;
    list_reply?: { id: string; title: string };
    button_reply?: { id: string; title: string };
  };
};

export async function POST(req: NextRequest) {
  // Read the RAW body first — HMAC must be computed over the exact bytes Meta signed.
  const raw = await req.text();
  const sig = verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"));
  if (!sig.ok) {
    return new NextResponse("Invalid signature", { status: 403 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    return NextResponse.json({ ok: true });
  }

  // Always ack fast; process inline (Meta retries on non-200).
  try {
    const supabase = await createServiceRoleClient();
    const entries = (body?.entry as Record<string, unknown>[]) || [];

    for (const entry of entries) {
      const changes = (entry?.changes as Record<string, unknown>[]) || [];
      for (const change of changes) {
        const value = (change?.value as Record<string, unknown>) || {};
        const messages = (value?.messages as WaMessage[]) || [];

        for (const msg of messages) {
          // Log every inbound message
          await supabase.from("whatsapp_messages").insert({
            direction: "inbound",
            wa_message_id: msg.id,
            type: msg.type,
            payload: msg,
          });

          // MCQ answer via interactive list (or button) reply
          const replyId =
            msg.interactive?.list_reply?.id || msg.interactive?.button_reply?.id;
          if (replyId) {
            const decoded = decodeAnswerId(replyId);
            if (decoded) {
              await recordAnswer(
                decoded.assignmentId,
                decoded.questionIndex,
                decoded.optionIndex
              );
              continue;
            }
          }

          // Text replies: opt-in keywords, else treat as a training question (RAG Q&A).
          const rawText = (msg.text?.body || "").trim();
          const text = rawText.toLowerCase();
          if (text && /^(yes|haan|start|ok|y)$/i.test(text)) {
            const waId = msg.from.replace(/\D/g, "");
            await supabase
              .from("dealers")
              .update({ whatsapp_opt_in: true, whatsapp_opt_in_at: new Date().toISOString() })
              .or(`whatsapp_id.eq.${waId},phone.eq.${waId}`);
          } else if (rawText) {
            // Dealer asked a question about their training material — answer from it.
            const qa = await answerDealerQuestion(msg.from, rawText);
            if (qa.answered && qa.to && qa.answer) {
              await sendText(qa.to, qa.answer);
            }
          }
        }
      }
    }
  } catch (e) {
    console.error("WhatsApp webhook error:", e);
    // still 200 so Meta doesn't hammer retries; we logged it
  }

  return NextResponse.json({ ok: true });
}
