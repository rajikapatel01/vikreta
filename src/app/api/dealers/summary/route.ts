// GET /api/dealers/summary?companyId= — call/training status roll-up across a company's
// dealer assignments (powers the "who got the call / who's done" counters).
//
// SECURITY (production gate — see PLAN.md §10): derives the company from the query string
// and uses the service-role client because the app is in intentional demo/no-auth mode.
// Before going public: derive companyId from the authenticated session (never the query
// string) and reject callers with no membership, or use the RLS-scoped session client.
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const companyId = req.nextUrl.searchParams.get("companyId");
    const supabase = await createServiceRoleClient();

    let q = supabase.from("dealer_assignments").select("status, call_status, test_status");
    if (companyId) q = q.eq("company_id", companyId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const rows = data ?? [];

    const callDone = (s: string | null) => s != null && ["done", "completed"].includes(s);

    return NextResponse.json({
      assigned: rows.length,
      callReceived: rows.filter((r) => callDone(r.call_status)).length,
      callPending: rows.filter((r) => !callDone(r.call_status)).length,
      testCompleted: rows.filter((r) => r.test_status === "completed").length,
      passed: rows.filter((r) => r.status === "passed").length,
      failed: rows.filter((r) => r.status === "failed").length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load summary";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
