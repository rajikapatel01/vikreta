// GET /api/training/[id] — one training module (outline) + product + its MCQ test (if any).
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createServiceRoleClient();

    const { data: module, error } = await supabase
      .from("training_modules")
      .select("*, products(name, category)")
      .eq("id", id)
      .single();
    if (error || !module) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    const { data: mcqTest } = await supabase
      .from("mcq_tests")
      .select("*")
      .eq("module_id", id)
      .maybeSingle();

    return NextResponse.json({ module, mcqTest: mcqTest ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load module";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
