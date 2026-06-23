// ElevenLabs post-call webhook. Fires when a training call ends.
// We store the transcript/duration, mark the call complete, and kick off the
// MCQ test over WhatsApp. Configure this URL in ElevenLabs > Conversational AI > Webhooks.

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { generateMcqTest, startTest } from "@/lib/mcq";
import { verifyElevenLabsSignature } from "@/lib/webhook-verify";

export async function POST(req: NextRequest) {
  // Verify the HMAC over the raw body before trusting any call/transcript data.
  const raw = await req.text();
  const sig = verifyElevenLabsSignature(raw, req.headers.get("elevenlabs-signature"));
  if (!sig.ok) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    return NextResponse.json({ ok: true });
  }

  try {
    const data = (body?.data as Record<string, unknown>) || body;
    const conversationId =
      (data?.conversation_id as string) || (data?.conversationId as string);
    const metadata = (data?.metadata as Record<string, unknown>) || {};
    const durationS = Number(metadata?.call_duration_secs) || null;
    const transcript = data?.transcript ?? null;

    if (!conversationId) {
      return NextResponse.json({ ok: true, note: "no conversation_id" });
    }

    const supabase = await createServiceRoleClient();
    const { data: call } = await supabase
      .from("calls")
      .select("*")
      .eq("provider_call_id", conversationId)
      .single();

    if (!call) {
      return NextResponse.json({ ok: true, note: "call not found" });
    }

    await supabase
      .from("calls")
      .update({
        status: "completed",
        duration_s: durationS,
        transcript,
        ended_at: new Date().toISOString(),
      })
      .eq("id", call.id);

    await supabase
      .from("dealer_assignments")
      .update({ call_status: "completed" })
      .eq("id", call.assignment_id);

    // Ensure an MCQ test exists for this module, then send the first question.
    const { data: existing } = await supabase
      .from("mcq_tests")
      .select("id")
      .eq("module_id", call.module_id)
      .maybeSingle();
    if (!existing) {
      await generateMcqTest(call.module_id);
    }
    await supabase
      .from("dealer_assignments")
      .update({ test_status: "sent" })
      .eq("id", call.assignment_id);
    await startTest(call.assignment_id);

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Call webhook error:", e);
    return NextResponse.json({ ok: true }); // ack; logged
  }
}
