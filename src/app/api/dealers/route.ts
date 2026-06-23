// GET /api/dealers — list dealers (service-role read; demo bypasses RLS).
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const companyId = req.nextUrl.searchParams.get("companyId");
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("dealers")
      .select("*")
      .order("created_at", { ascending: false });
    if (companyId) query = query.eq("company_id", companyId);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return NextResponse.json({ dealers: data ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load dealers";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
