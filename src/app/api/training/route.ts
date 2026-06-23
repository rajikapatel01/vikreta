// GET /api/training — list training modules (with product + company).
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const companyId = req.nextUrl.searchParams.get("companyId");
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("training_modules")
      .select("*, products(name, category), companies(name)")
      .order("created_at", { ascending: false });
    if (companyId) query = query.eq("company_id", companyId);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return NextResponse.json({ modules: data ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load modules";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
