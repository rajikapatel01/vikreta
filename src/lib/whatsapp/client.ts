// Meta WhatsApp Cloud API client (the official, Meta-approved integration).
// Docs: https://developers.facebook.com/docs/whatsapp/cloud-api
//
// All sends go through graph.facebook.com/<version>/<PHONE_NUMBER_ID>/messages.
// Business-initiated messages require an approved template; once a dealer replies,
// a 24h window opens in which free-form (text/interactive) messages are allowed.

import { META, isConfigured } from "@/lib/config";

const endpoint = () =>
  `${META.graphBase}/${META.graphVersion}/${META.phoneNumberId}/messages`;

export function whatsappReady(): boolean {
  return isConfigured(META.accessToken) && isConfigured(META.phoneNumberId);
}

type SendResult = { ok: boolean; messageId?: string; error?: string; raw?: unknown };

async function send(body: Record<string, unknown>): Promise<SendResult> {
  if (!whatsappReady()) {
    return { ok: false, error: "WhatsApp not configured (placeholder Meta credentials)" };
  }
  try {
    const res = await fetch(endpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${META.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
    });
    const json = await res.json();
    if (!res.ok) {
      return { ok: false, error: json?.error?.message || `HTTP ${res.status}`, raw: json };
    }
    return { ok: true, messageId: json?.messages?.[0]?.id, raw: json };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "send failed" };
  }
}

/** Plain text message (only inside the 24h customer-service window). */
export function sendText(to: string, text: string) {
  return send({ to, type: "text", text: { body: text, preview_url: false } });
}

/** Send a document (e.g. the product training PDF) by hosted URL. */
export function sendDocument(to: string, link: string, filename: string, caption?: string) {
  return send({ to, type: "document", document: { link, filename, caption } });
}

/** Approved template message (business-initiated, e.g. the training invite). */
export function sendTemplate(
  to: string,
  templateName: string,
  languageCode: string,
  bodyParams: string[] = []
) {
  return send({
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      components: bodyParams.length
        ? [{ type: "body", parameters: bodyParams.map((t) => ({ type: "text", text: t })) }]
        : undefined,
    },
  });
}

export type ListRow = { id: string; title: string; description?: string };

/**
 * Interactive LIST message — used for MCQ questions (up to 10 rows; we use 4).
 * WhatsApp limits: row title <= 24 chars, description <= 72 chars, button text <= 20.
 */
export function sendInteractiveList(
  to: string,
  bodyText: string,
  buttonText: string,
  rows: ListRow[],
  header?: string
) {
  const safeRows = rows.slice(0, 10).map((r) => ({
    id: r.id.slice(0, 200),
    title: r.title.slice(0, 24),
    description: r.description ? r.description.slice(0, 72) : undefined,
  }));
  return send({
    to,
    type: "interactive",
    interactive: {
      type: "list",
      ...(header ? { header: { type: "text", text: header.slice(0, 60) } } : {}),
      body: { text: bodyText.slice(0, 1024) },
      action: {
        button: buttonText.slice(0, 20),
        sections: [{ title: "Options", rows: safeRows }],
      },
    },
  });
}

/** Interactive reply BUTTONS (max 3) — handy for yes/no opt-in confirmations. */
export function sendButtons(
  to: string,
  bodyText: string,
  buttons: { id: string; title: string }[]
) {
  return send({
    to,
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: bodyText.slice(0, 1024) },
      action: {
        buttons: buttons.slice(0, 3).map((b) => ({
          type: "reply",
          reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) },
        })),
      },
    },
  });
}
