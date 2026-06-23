// Central product defaults. Confirmed with the team:
//   5 MCQs per test, 60% pass mark, WhatsApp list (4 options), Hindi/Hinglish.

export const TRAINING_DEFAULTS = {
  mcqCount: 5,
  passMark: 60, // percent; 3/5 correct passes
  mcqOptionCount: 4, // WhatsApp list rows per question
  language: "hi" as const, // hi = Hindi/Hinglish
};

export const META = {
  graphVersion: process.env.META_GRAPH_VERSION || "v22.0",
  graphBase: "https://graph.facebook.com",
  phoneNumberId: process.env.META_PHONE_NUMBER_ID || "",
  accessToken: process.env.META_ACCESS_TOKEN || "",
  verifyToken: process.env.META_VERIFY_TOKEN || "",
};

export const ELEVENLABS = {
  apiKey: process.env.ELEVENLABS_API_KEY || "",
  apiBase: "https://api.elevenlabs.io",
  agentId: process.env.ELEVENLABS_AGENT_ID || "",
  agentPhoneNumberId: process.env.ELEVENLABS_AGENT_PHONE_NUMBER_ID || "",
};

// A value is "real" if it's set and not one of the obvious demo placeholders.
export function isConfigured(value: string | undefined): boolean {
  if (!value) return false;
  if (/^1234567890/.test(value)) return false; // demo Meta/Twilio placeholders
  if (/^AC1234/.test(value)) return false; // demo Twilio SID
  if (value.startsWith("placeholder")) return false;
  return true;
}

export const integrationStatus = () => ({
  supabase: isConfigured(process.env.NEXT_PUBLIC_SUPABASE_URL),
  groq: isConfigured(process.env.GROQ_API_KEY),
  elevenlabs: isConfigured(ELEVENLABS.apiKey) && isConfigured(ELEVENLABS.agentId),
  whatsapp: isConfigured(META.accessToken) && isConfigured(META.phoneNumberId),
});
