// Launch a campaign: target dealers, create assignments, then (auto-outbound) send the
// WhatsApp training invite + place the ElevenLabs call for each dealer. Degrades gracefully
// when WhatsApp/ElevenLabs aren't configured yet (placeholder credentials) — the campaign and
// assignments are still created so the dashboard works; sends are simply skipped and reported.

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { sendTemplate, whatsappReady } from "@/lib/whatsapp/client";
import { startOutboundCall, elevenLabsReady } from "@/lib/elevenlabs/client";
import { generateMcqTest, toWaId } from "@/lib/mcq";

// Hard cap on how many dealers we dial synchronously per launch (demo safety).
const MAX_OUTBOUND_PER_LAUNCH = 25;

export async function POST(req: NextRequest) {
  try {
    const {
      moduleId,
      title,
      targetRegions,
      targetStates,
      targetDealerTypes,
      deadline,
      reminderFrequency = "daily",
      companyId,
      createdBy,
    } = await req.json();

    const supabase = await createServiceRoleClient();

    // training_campaigns.deadline is NOT NULL — default to 30 days out when the
    // caller doesn't supply one (the form's deadline field is optional).
    const effectiveDeadline = deadline || new Date(Date.now() + 30 * 86400000).toISOString();

    let query = supabase
      .from("dealers")
      .select("id, full_name, phone, whatsapp_id, whatsapp_opt_in, preferred_language")
      .eq("company_id", companyId)
      .eq("is_active", true);

    if (targetRegions?.length > 0) query = query.in("region", targetRegions);
    if (targetStates?.length > 0) query = query.in("state", targetStates);
    if (targetDealerTypes?.length > 0) query = query.in("dealer_type", targetDealerTypes);

    const { data: dealers, error: dealerError } = await query;
    if (dealerError) {
      return NextResponse.json({ error: dealerError.message }, { status: 500 });
    }

    // Create campaign
    const { data: campaign, error: campaignError } = await supabase
      .from("training_campaigns")
      .insert({
        company_id: companyId,
        module_id: moduleId,
        title,
        target_regions: targetRegions || [],
        target_states: targetStates || [],
        target_dealer_types: targetDealerTypes || [],
        total_dealers_targeted: dealers?.length || 0,
        start_date: new Date().toISOString(),
        deadline: effectiveDeadline,
        reminder_frequency: reminderFrequency,
        status: "active",
        created_by: createdBy,
      })
      .select()
      .single();

    if (campaignError) {
      return NextResponse.json({ error: campaignError.message }, { status: 500 });
    }

    // Make sure an MCQ test exists for this module before dealers finish their calls.
    let mcqReady = false;
    try {
      const { data: existing } = await supabase
        .from("mcq_tests")
        .select("id")
        .eq("module_id", moduleId)
        .maybeSingle();
      if (!existing) await generateMcqTest(moduleId);
      mcqReady = true;
    } catch (e) {
      console.error("MCQ ensure failed at launch:", e);
    }

    // Module language for call/invite personalization
    const { data: module } = await supabase
      .from("training_modules")
      .select("language, title, products(name)")
      .eq("id", moduleId)
      .single();
    const productName =
      (module?.products as { name?: string } | null)?.name || module?.title || "naya product";
    const langCode = module?.language || "hi";

    const waOn = whatsappReady();
    const callOn = elevenLabsReady();
    let invitesSent = 0;
    let callsStarted = 0;

    const list = dealers || [];
    for (let i = 0; i < list.length; i++) {
      const dealer = list[i];

      // Create the assignment
      const { data: assignment } = await supabase
        .from("dealer_assignments")
        .insert({
          campaign_id: campaign.id,
          module_id: moduleId,
          dealer_id: dealer.id,
          company_id: companyId,
          status: "invited",
          invited_at: new Date().toISOString(),
        })
        .select()
        .single();
      if (!assignment) continue;

      if (i >= MAX_OUTBOUND_PER_LAUNCH) continue; // remaining dialed by a later batch/reminder job

      const to = toWaId(dealer.whatsapp_id || dealer.phone || "");

      // 1. WhatsApp invite (approved template, business-initiated)
      if (waOn && to) {
        const r = await sendTemplate(to, "training_invite", langCode, [
          dealer.full_name || "ji",
          productName,
        ]);
        if (r.ok) {
          invitesSent++;
          await supabase
            .from("dealer_assignments")
            .update({ invite_sent_at: new Date().toISOString() })
            .eq("id", assignment.id);
          await supabase.from("whatsapp_messages").insert({
            dealer_id: dealer.id,
            assignment_id: assignment.id,
            company_id: companyId,
            direction: "outbound",
            wa_message_id: r.messageId,
            type: "template",
            payload: { template: "training_invite", params: [dealer.full_name, productName] },
          });
        }
      }

      // 2. ElevenLabs training call
      if (callOn && to) {
        const r = await startOutboundCall("+" + to, {
          dealer_name: dealer.full_name || "ji",
          product_name: productName,
          company_id: companyId,
          language: langCode,
        });
        const { data: call } = await supabase
          .from("calls")
          .insert({
            assignment_id: assignment.id,
            dealer_id: dealer.id,
            module_id: moduleId,
            company_id: companyId,
            provider: "elevenlabs",
            provider_call_id: r.conversationId || null,
            status: r.ok ? "queued" : "failed",
            language_used: langCode,
          })
          .select()
          .single();
        if (r.ok) {
          callsStarted++;
          await supabase
            .from("dealer_assignments")
            .update({ call_status: "queued", status: "in_progress" })
            .eq("id", assignment.id);
        }
        void call;
      }
    }

    return NextResponse.json({
      success: true,
      campaign,
      dealers_targeted: list.length,
      mcq_ready: mcqReady,
      whatsapp_configured: waOn,
      calls_configured: callOn,
      invites_sent: invitesSent,
      calls_started: callsStarted,
      note:
        !waOn || !callOn
          ? "Campaign created. WhatsApp and/or ElevenLabs not configured yet — invites/calls were skipped. Add real credentials to enable outbound."
          : undefined,
    });
  } catch (error) {
    console.error("Campaign launch error:", error);
    const message = error instanceof Error ? error.message : "Launch failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
