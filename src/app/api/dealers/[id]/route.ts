// GET /api/dealers/[id] — a dealer + their training assignments (call/test status).
//
// SECURITY (production gate — see PLAN.md §10): trusts the id and uses the service-role
// client because the app is in intentional demo/no-auth mode (login bypassed) so there is
// no manager session to authorize against. Before going public: authenticate via the
// Supabase session client and add `.eq('company_id', session.companyId)` (or rely on RLS)
// so a manager can only read dealers in their own company.
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createServiceRoleClient();

    const { data: dealer, error } = await supabase
      .from("dealers")
      .select("*")
      .eq("id", id)
      .single();
    if (error || !dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    const { data: assignments } = await supabase
      .from("dealer_assignments")
      .select("id, status, call_status, test_status, test_score, score, invited_at, completed_at, training_campaigns(title), training_modules(title, products(name))")
      .eq("dealer_id", id)
      .order("created_at", { ascending: false });

    return NextResponse.json({ dealer, assignments: assignments ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load dealer";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
