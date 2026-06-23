// POST /api/whatsapp/ask — simulate a dealer asking a training question.
// Returns the grounded answer (and logs/flags it) without needing a live WhatsApp number.
// In production the same answerDealerQuestion() runs inside the inbound webhook.
import { NextRequest, NextResponse } from "next/server";
import { answerDealerQuestion } from "@/lib/qa";

export async function POST(req: NextRequest) {
  try {
    // SECURITY: this is a dev/test simulator only. Disabled in production so it can't be
    // used to read any dealer's training material by guessing a phone number. In production
    // the same answerDealerQuestion() runs only from the signed Meta inbound webhook.
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const { waId, phone, question } = await req.json();
    const who = waId || phone;
    if (!who || !question) {
      return NextResponse.json({ error: "waId (or phone) and question are required" }, { status: 400 });
    }
    const result = await answerDealerQuestion(String(who), String(question));
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Q&A failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
