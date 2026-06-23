// GET /api/dashboard — aggregate counts + chart data for the home dashboard.
// Pass ?companyId= to scope EVERYTHING (counts and charts) to a single company.
// A brand-new company with no activity returns zero counts and empty chart series,
// so the dashboard renders clean empty-states instead of demo data.
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const companyId = req.nextUrl.searchParams.get("companyId");
    const supabase = await createServiceRoleClient();

    const scoped = (table: string) => {
      let q = supabase.from(table).select("*", { count: "exact", head: true });
      if (companyId) q = q.eq("company_id", companyId);
      return q;
    };

    const counts: Record<string, number> = {};
    for (const t of ["dealers", "training_modules", "training_campaigns", "dealer_assignments"]) {
      const { count } = await scoped(t);
      counts[t] = count ?? 0;
    }
    counts.companies = companyId ? 1 : (await supabase.from("companies").select("*", { count: "exact", head: true })).count ?? 0;

    // Distinct product count (mirror the deduped catalog).
    let prodQuery = supabase.from("products").select("company_id, name");
    if (companyId) prodQuery = prodQuery.eq("company_id", companyId);
    const { data: prods } = await prodQuery;
    counts.products = new Set((prods ?? []).map((p) => `${p.company_id}|${p.name}`)).size;

    // Dealer averages + regional completion.
    let dealerQuery = supabase.from("dealers").select("average_score, total_trainings_completed, region");
    if (companyId) dealerQuery = dealerQuery.eq("company_id", companyId);
    const { data: dealerStats } = await dealerQuery;
    const dealers = dealerStats ?? [];
    const trained = dealers.filter((d) => (d.total_trainings_completed ?? 0) > 0).length;
    const avgScore = dealers.length
      ? Math.round(dealers.reduce((s, d) => s + (d.average_score ?? 0), 0) / dealers.length)
      : 0;

    // ── Chart data (all company-scoped; empty arrays when there's no activity) ──

    // Regional completion: average score per region (only regions that have dealers).
    const byRegion = new Map<string, { sum: number; n: number }>();
    for (const d of dealers) {
      const region = (d.region ?? "").trim();
      if (!region) continue;
      const cur = byRegion.get(region) ?? { sum: 0, n: 0 };
      cur.sum += d.average_score ?? 0;
      cur.n += 1;
      byRegion.set(region, cur);
    }
    const regionCompletion = [...byRegion.entries()].map(([name, { sum, n }]) => ({
      name,
      value: Math.round(sum / n),
    }));

    // Pull this company's assignments (with dealer + module names) for status + recents + trend.
    let asgQuery = supabase
      .from("dealer_assignments")
      .select("status, score, test_score, completed_at, dealers(name, city), training_modules(title)")
      .order("completed_at", { ascending: false });
    if (companyId) asgQuery = asgQuery.eq("company_id", companyId);
    const { data: asgRaw } = await asgQuery;
    type Asg = {
      status: string | null;
      score: number | null;
      test_score: number | null;
      completed_at: string | null;
      dealers: { name: string | null; city: string | null } | { name: string | null; city: string | null }[] | null;
      training_modules: { title: string | null } | { title: string | null }[] | null;
    };
    const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
    const assignments = (asgRaw ?? []) as Asg[];

    // Dealer status donut: Completed / In Progress / Pending.
    const isDone = (s: string | null) => s === "completed" || s === "passed";
    const isProg = (s: string | null) => s === "in_progress" || s === "started";
    const dealerStatus = [
      { name: "Completed", value: assignments.filter((a) => isDone(a.status)).length, color: "#b8512f" },
      { name: "In Progress", value: assignments.filter((a) => isProg(a.status)).length, color: "#d99a2b" },
      { name: "Pending", value: assignments.filter((a) => !isDone(a.status) && !isProg(a.status)).length, color: "#1f7a6b" },
    ];

    // Recent completions: latest 5 done assignments.
    const recentCompletions = assignments
      .filter((a) => isDone(a.status) && a.completed_at)
      .slice(0, 5)
      .map((a) => {
        const dealer = first(a.dealers);
        const mod = first(a.training_modules);
        return {
          name: dealer?.name ?? "Dealer",
          city: dealer?.city ?? "",
          module: mod?.title ?? "Training",
          score: a.score ?? a.test_score ?? 0,
        };
      });

    // Daily trainings: completions per day over the last 14 days (oldest → newest).
    const DAYS = 14;
    const dayCounts = new Array(DAYS).fill(0);
    const now = Date.now();
    const dayMs = 86400000;
    for (const a of assignments) {
      if (!isDone(a.status) || !a.completed_at) continue;
      const t = new Date(a.completed_at).getTime();
      if (Number.isNaN(t)) continue;
      const ago = Math.floor((now - t) / dayMs);
      if (ago >= 0 && ago < DAYS) dayCounts[DAYS - 1 - ago] += 1;
    }
    // Only emit a series if there's at least one completion (keeps the empty-state clean).
    const dailyTrainings = dayCounts.some((n) => n > 0) ? dayCounts : [];

    return NextResponse.json({
      counts,
      dealersTrained: trained,
      avgScore,
      charts: { dealerStatus, recentCompletions, regionCompletion, dailyTrainings },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load dashboard";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
