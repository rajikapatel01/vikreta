// Start an ElevenLabs voice training call for a single dealer assignment.
// Creates a `calls` row and dials the dealer; the post-call webhook closes the loop.

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { startOutboundCall } from "@/lib/elevenlabs/client";
import { toWaId } from "@/lib/mcq";

export async function POST(req: NextRequest) {
  try {
    const { assignmentId } = await req.json();
    const supabase = await createServiceRoleClient();

    const { data: assignment } = await supabase
      .from("dealer_assignments")
      .select("*, dealers(*), training_modules(*, products(*))")
      .eq("id", assignmentId)
      .single();

    if (!assignment) {
      return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
    }

    const dealer = assignment.dealers;
    const product = assignment.training_modules?.products;
    const toNumber = "+" + toWaId(dealer?.phone || dealer?.whatsapp_id || "");

    const result = await startOutboundCall(toNumber, {
      dealer_name: dealer?.full_name || "ji",
      product_name: product?.name || assignment.training_modules?.title || "naya product",
      company_id: assignment.company_id,
      language: assignment.training_modules?.language || "hi",
    });

    // Record the call attempt regardless of outcome
    const { data: call } = await supabase
      .from("calls")
      .insert({
        assignment_id: assignmentId,
        dealer_id: assignment.dealer_id,
        module_id: assignment.module_id,
        company_id: assignment.company_id,
        provider: "elevenlabs",
        provider_call_id: result.conversationId || null,
        status: result.ok ? "queued" : "failed",
        language_used: assignment.training_modules?.language || "hi",
      })
      .select()
      .single();

    await supabase
      .from("dealer_assignments")
      .update({ call_status: result.ok ? "queued" : "failed", status: "in_progress" })
      .eq("id", assignmentId);

    if (!result.ok) {
      return NextResponse.json({ error: result.error, call }, { status: 502 });
    }
    return NextResponse.json({ success: true, call, conversationId: result.conversationId });
  } catch (error) {
    console.error("Call start error:", error);
    const message = error instanceof Error ? error.message : "Call start failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
