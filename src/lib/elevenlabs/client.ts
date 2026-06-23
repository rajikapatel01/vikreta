// ElevenLabs Conversational AI — outbound phone calls via the native Twilio integration.
// Docs: https://elevenlabs.io/docs/conversational-ai/phone-numbers/twilio-integration
//
// Setup (done in the ElevenLabs dashboard, then put ids in .env.local):
//   1. Create a Conversational AI Agent (Hindi voice, trainer prompt, product PDF as knowledge base).
//   2. Connect a Twilio phone number to ElevenLabs -> gives an agent_phone_number_id.
//   3. Set ELEVENLABS_AGENT_ID and ELEVENLABS_AGENT_PHONE_NUMBER_ID.

import { ELEVENLABS, isConfigured } from "@/lib/config";

export function elevenLabsReady(): boolean {
  return (
    isConfigured(ELEVENLABS.apiKey) &&
    isConfigured(ELEVENLABS.agentId) &&
    isConfigured(ELEVENLABS.agentPhoneNumberId)
  );
}

type OutboundResult = { ok: boolean; conversationId?: string; callSid?: string; error?: string };

/**
 * Start an outbound training call. dynamicVars are injected into the agent prompt
 * (e.g. dealer_name, product_name, company_name, language) so one agent serves all dealers.
 */
export async function startOutboundCall(
  toNumber: string,
  dynamicVars: Record<string, string>
): Promise<OutboundResult> {
  if (!elevenLabsReady()) {
    return { ok: false, error: "ElevenLabs not configured (missing API key / agent ids)" };
  }
  try {
    const res = await fetch(`${ELEVENLABS.apiBase}/v1/convai/twilio/outbound-call`, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agent_id: ELEVENLABS.agentId,
        agent_phone_number_id: ELEVENLABS.agentPhoneNumberId,
        to_number: toNumber,
        conversation_initiation_client_data: {
          dynamic_variables: dynamicVars,
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      return { ok: false, error: json?.detail?.message || json?.message || `HTTP ${res.status}` };
    }
    return { ok: true, conversationId: json?.conversation_id, callSid: json?.callSid };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "call failed" };
  }
}
