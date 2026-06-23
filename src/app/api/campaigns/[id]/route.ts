// GET /api/campaigns/[id] — one campaign with real, derived analytics computed entirely
// from its own dealer_assignments. No demo data: a campaign with no assignments returns
// zeroed stats and empty breakdowns.
//
// SECURITY (production gate — see PLAN.md §10): looks up by id with the service-role client
// because the app is in intentional demo/no-auth mode. Before going public, authenticate and
// scope by the manager's company (or rely on RLS) so campaigns can't be read across tenants.
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createServiceRoleClient();

    const { data: campaign, error } = await supabase
      .from("training_campaigns")
      .select("*, training_modules(title, products(name))")
      .eq("id", id)
      .single();
    if (error || !campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const { data: asgRaw } = await supabase
      .from("dealer_assignments")
      .select("status, score, invited_at, completed_at, dealers(name, city, state, region)")
      .eq("campaign_id", id)
      .order("created_at", { ascending: false });

    type Asg = {
      status: string | null;
      score: number | null;
      invited_at: string | null;
      completed_at: string | null;
      dealers: { name: string | null; city: string | null; state: string | null; region: string | null }
        | { name: string | null; city: string | null; state: string | null; region: string | null }[] | null;
    };
    const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
    const assignments = (asgRaw ?? []) as Asg[];

    const isDone = (s: string | null) => s === "completed" || s === "passed";
    const isPass = (s: string | null) => s === "passed";
    const isStarted = (s: string | null) => ["started", "in_progress", "completed", "passed", "failed"].includes(s ?? "");
    const isInvited = (s: string | null, inv: string | null) => inv != null || (s != null && s !== "pending");

    const targeted = campaign.total_dealers_targeted || assignments.length;
    const invited = assignments.filter((a) => isInvited(a.status, a.invited_at)).length;
    const started = assignments.filter((a) => isStarted(a.status)).length;
    const completed = assignments.filter((a) => isDone(a.status)).length;
    const passed = assignments.filter((a) => isPass(a.status)).length;
    const doneScores = assignments.filter((a) => isDone(a.status)).map((a) => a.score ?? 0);
    const averageScore = doneScores.length ? Math.round(doneScores.reduce((s, n) => s + n, 0) / doneScores.length) : 0;

    // Score distribution buckets.
    const buckets = [
      { range: "0-20", min: 0, max: 20 },
      { range: "21-40", min: 21, max: 40 },
      { range: "41-60", min: 41, max: 60 },
      { range: "61-80", min: 61, max: 80 },
      { range: "81-100", min: 81, max: 100 },
    ];
    const scoreDistribution = buckets.map((b) => ({
      range: b.range,
      count: doneScores.filter((s) => s >= b.min && s <= b.max).length,
    }));

    // Region leaderboard (completion % per region).
    const regionMap = new Map<string, { total: number; done: number }>();
    const stateMap = new Map<string, { total: number; done: number }>();
    const dealerStatuses = assignments.map((a) => {
      const d = first(a.dealers);
      const region = (d?.region ?? "").trim();
      const state = (d?.state ?? "").trim();
      if (region) {
        const r = regionMap.get(region) ?? { total: 0, done: 0 };
        r.total += 1; if (isDone(a.status)) r.done += 1; regionMap.set(region, r);
      }
      if (state) {
        const s = stateMap.get(state) ?? { total: 0, done: 0 };
        s.total += 1; if (isDone(a.status)) s.done += 1; stateMap.set(state, s);
      }
      return { name: d?.name ?? "Dealer", city: d?.city ?? "", status: a.status ?? "pending", score: a.score };
    });

    const regionLeaderboard = [...regionMap.entries()]
      .map(([region, v]) => ({ region, completion: Math.round((v.done / v.total) * 100), dealers: v.total }))
      .sort((a, b) => b.completion - a.completion);

    const stateMapData: Record<string, { name: string; completion: number; dealers: number }> = {};
    for (const [state, v] of stateMap.entries()) {
      stateMapData[state] = { name: state, completion: Math.round((v.done / v.total) * 100), dealers: v.total };
    }

    const mod = first(campaign.training_modules as { title: string | null; products: { name: string | null } | { name: string | null }[] | null } | null);
    const prod = mod ? first(mod.products) : null;

    return NextResponse.json({
      campaign: {
        id: campaign.id,
        title: campaign.title,
        product: prod?.name ?? mod?.title ?? "Training",
        status: campaign.status,
        deadline: campaign.deadline,
        totals: { targeted, invited, started, completed, passed, averageScore },
      },
      scoreDistribution,
      regionLeaderboard,
      stateMapData,
      dealerStatuses,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load campaign";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
