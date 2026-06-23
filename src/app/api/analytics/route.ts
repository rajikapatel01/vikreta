// GET /api/analytics?companyId= — derived analytics for one company, computed entirely
// from that company's real assignments/dealers/products. Every series is empty/zero when
// there's no activity, so a brand-new company shows clean empty-states (no demo data).
//
// SECURITY (production gate — see PLAN.md §10): scopes by the companyId query param using
// the service-role client because the app is in intentional demo/no-auth mode. Before going
// public, derive companyId from the authenticated session (never the query string).
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export async function GET(req: NextRequest) {
  try {
    const companyId = req.nextUrl.searchParams.get("companyId");
    const supabase = await createServiceRoleClient();

    // Dealers (for regions + performance tiers).
    let dealerQ = supabase.from("dealers").select("average_score, region");
    if (companyId) dealerQ = dealerQ.eq("company_id", companyId);
    const { data: dealersRaw } = await dealerQ;
    const dealers = dealersRaw ?? [];

    // Assignments with product + module joins (for trend, product effectiveness, time-of-day).
    let asgQ = supabase
      .from("dealer_assignments")
      .select("status, score, test_score, completed_at, training_modules(title, products(name))");
    if (companyId) asgQ = asgQ.eq("company_id", companyId);
    const { data: asgRaw } = await asgQ;
    type Asg = {
      status: string | null;
      score: number | null;
      test_score: number | null;
      completed_at: string | null;
      training_modules: { title: string | null; products: { name: string | null } | { name: string | null }[] | null } | { title: string | null; products: unknown }[] | null;
    };
    const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
    const assignments = (asgRaw ?? []) as Asg[];
    const isDone = (s: string | null) => s === "completed" || s === "passed";
    const isPass = (s: string | null) => s === "passed";

    // ── Monthly trend (last 6 months): completions + avg score ──
    const monthBuckets = new Map<string, { key: number; label: string; completions: number; scoreSum: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.getFullYear() * 12 + d.getMonth();
      monthBuckets.set(`${key}`, { key, label: MONTHS[d.getMonth()], completions: 0, scoreSum: 0 });
    }
    for (const a of assignments) {
      if (!isDone(a.status) || !a.completed_at) continue;
      const d = new Date(a.completed_at);
      if (Number.isNaN(d.getTime())) continue;
      const bucket = monthBuckets.get(`${d.getFullYear() * 12 + d.getMonth()}`);
      if (!bucket) continue;
      bucket.completions += 1;
      bucket.scoreSum += a.score ?? a.test_score ?? 0;
    }
    const monthlyTrend = [...monthBuckets.values()].map((b) => ({
      month: b.label,
      completions: b.completions,
      avgScore: b.completions ? Math.round(b.scoreSum / b.completions) : 0,
    }));
    const hasTrend = monthlyTrend.some((m) => m.completions > 0);

    // ── Region performance ──
    const regionMap = new Map<string, { dealers: number; scoreSum: number }>();
    for (const d of dealers) {
      const region = (d.region ?? "").trim();
      if (!region) continue;
      const cur = regionMap.get(region) ?? { dealers: 0, scoreSum: 0 };
      cur.dealers += 1;
      cur.scoreSum += d.average_score ?? 0;
      regionMap.set(region, cur);
    }
    const regionPerformance = [...regionMap.entries()].map(([region, v]) => ({
      region,
      dealers: v.dealers,
      avgScore: Math.round(v.scoreSum / v.dealers),
    }));

    // ── Product effectiveness: completion + pass rate per product ──
    const prodMap = new Map<string, { total: number; done: number; passed: number; scoreSum: number }>();
    for (const a of assignments) {
      const mod = first(a.training_modules);
      const prod = mod ? first(mod.products as { name: string | null } | { name: string | null }[] | null) : null;
      const name = prod?.name;
      if (!name) continue;
      const cur = prodMap.get(name) ?? { total: 0, done: 0, passed: 0, scoreSum: 0 };
      cur.total += 1;
      if (isDone(a.status)) { cur.done += 1; cur.scoreSum += a.score ?? a.test_score ?? 0; }
      if (isPass(a.status)) cur.passed += 1;
      prodMap.set(name, cur);
    }
    const productEffectiveness = [...prodMap.entries()].map(([product, v]) => ({
      product,
      completionRate: v.total ? Math.round((v.done / v.total) * 100) : 0,
      passRate: v.total ? Math.round((v.passed / v.total) * 100) : 0,
      avgScore: v.done ? Math.round(v.scoreSum / v.done) : 0,
    }));

    // ── Dealer performance tiers (by average_score) ──
    const tierDefs = [
      { tier: "Top Performers (80%+)", min: 80, color: "bg-green-500" },
      { tier: "Good (60-80%)", min: 60, color: "bg-blue-500" },
      { tier: "Needs Improvement (40-60%)", min: 40, color: "bg-yellow-500" },
      { tier: "At Risk (<40%)", min: 0, color: "bg-red-500" },
    ];
    const scoredDealers = dealers.filter((d) => (d.average_score ?? 0) > 0);
    const performanceTiers = tierDefs.map((t, i) => {
      const upper = i === 0 ? Infinity : tierDefs[i - 1].min;
      const count = scoredDealers.filter((d) => (d.average_score ?? 0) >= t.min && (d.average_score ?? 0) < upper).length;
      return { tier: t.tier, color: t.color, count, pct: scoredDealers.length ? Math.round((count / scoredDealers.length) * 100) : 0 };
    });
    const hasTiers = scoredDealers.length > 0;

    // ── Time-of-day analysis (completions by hour) ──
    const hourCounts = new Array(24).fill(0);
    let anyHour = false;
    for (const a of assignments) {
      if (!isDone(a.status) || !a.completed_at) continue;
      const d = new Date(a.completed_at);
      if (Number.isNaN(d.getTime())) continue;
      hourCounts[d.getHours()] += 1;
      anyHour = true;
    }
    const fmtHour = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;
    const timeAnalysis = anyHour
      ? hourCounts.map((completions, h) => ({ hour: fmtHour(h), completions })).filter((_, h) => h >= 7 && h <= 20)
      : [];

    return NextResponse.json({
      monthlyTrend: hasTrend ? monthlyTrend : [],
      regionPerformance,
      productEffectiveness,
      performanceTiers: hasTiers ? performanceTiers : [],
      timeAnalysis,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load analytics";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
