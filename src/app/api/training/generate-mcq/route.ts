// Generate (or regenerate) the 5-question MCQ test for a training module.
// Called from the dashboard after a training module is created/edited.

import { NextRequest, NextResponse } from "next/server";
import { generateMcqTest, getMcqTest } from "@/lib/mcq";

// Load the existing MCQ test for a module (so the dashboard can show current state).
export async function GET(req: NextRequest) {
  try {
    const moduleId = req.nextUrl.searchParams.get("moduleId");
    if (!moduleId) {
      return NextResponse.json({ error: "moduleId required" }, { status: 400 });
    }
    const test = await getMcqTest(moduleId);
    return NextResponse.json({ test: test ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load MCQ test";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { moduleId } = await req.json();
    if (!moduleId) {
      return NextResponse.json({ error: "moduleId required" }, { status: 400 });
    }
    const test = await generateMcqTest(moduleId);
    return NextResponse.json({ success: true, test });
  } catch (error) {
    console.error("MCQ generation error:", error);
    const message = error instanceof Error ? error.message : "MCQ generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
