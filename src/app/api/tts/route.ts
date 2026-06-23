import { NextRequest, NextResponse } from "next/server";

/**
 * TTS endpoint — always returns fallback=true so the client uses browser SpeechSynthesis API.
 * Browser Web Speech API supports hi-IN and en-IN voices on Chrome/Android out of the box.
 * This avoids any paid TTS service while still working on cheap Android phones.
 */
export async function POST(req: NextRequest) {
  const { text } = await req.json();
  return NextResponse.json({ fallback: true, text });
}
