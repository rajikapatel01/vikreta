// Webhook signature verification for inbound provider callbacks.
// Both webhooks are public endpoints (Meta / ElevenLabs must reach them), so we authenticate
// the SENDER via HMAC instead of a user session.
//
// Enforcement model: when the signing secret is a real (configured) value we REQUIRE a valid
// signature and reject otherwise. When it's still a demo placeholder we allow the request through
// (so local curl/testing works) but log a warning — never silently in production.

import crypto from "crypto";
import { isConfigured } from "@/lib/config";

function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length !== bb.length || ba.length === 0) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export type VerifyResult = { ok: boolean; enforced: boolean; reason?: string };

/**
 * Meta WhatsApp: X-Hub-Signature-256 = "sha256=" + HMAC_SHA256(rawBody, META_APP_SECRET).
 */
export function verifyMetaSignature(rawBody: string, header: string | null): VerifyResult {
  const secret = process.env.META_APP_SECRET || "";
  if (!isConfigured(secret)) {
    console.warn("[whatsapp webhook] META_APP_SECRET is a placeholder — signature check skipped (dev only)");
    return { ok: true, enforced: false, reason: "secret not configured" };
  }
  if (!header || !header.startsWith("sha256=")) {
    return { ok: false, enforced: true, reason: "missing signature header" };
  }
  const provided = header.slice("sha256=".length);
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  return { ok: safeEqualHex(provided, expected), enforced: true };
}

/**
 * ElevenLabs: ElevenLabs-Signature = "t=<unix>,v0=<hex>" where
 * hex = HMAC_SHA256(`${t}.${rawBody}`, ELEVENLABS_WEBHOOK_SECRET).
 */
export function verifyElevenLabsSignature(rawBody: string, header: string | null): VerifyResult {
  const secret = process.env.ELEVENLABS_WEBHOOK_SECRET || "";
  if (!isConfigured(secret)) {
    console.warn("[calls webhook] ELEVENLABS_WEBHOOK_SECRET is a placeholder — signature check skipped (dev only)");
    return { ok: true, enforced: false, reason: "secret not configured" };
  }
  if (!header) return { ok: false, enforced: true, reason: "missing signature header" };

  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()];
    })
  );
  const t = parts["t"];
  const v0 = parts["v0"];
  if (!t || !v0) return { ok: false, enforced: true, reason: "malformed signature header" };

  const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`, "utf8").digest("hex");
  return { ok: safeEqualHex(v0, expected), enforced: true };
}
