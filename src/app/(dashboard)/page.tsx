"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useCompany } from "@/lib/company-context";
import { Megaphone, Users, GraduationCap, Trophy, ArrowUpRight, Inbox } from "lucide-react";

const fadeUp = { hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } };

type DealerStatusSlice = { name: string; value: number; color: string };
type RecentCompletion = { name: string; city: string; module: string; score: number };
type RegionSlice = { name: string; value: number };
type Charts = {
  dealerStatus: DealerStatusSlice[];
  recentCompletions: RecentCompletion[];
  regionCompletion: RegionSlice[];
  dailyTrainings: number[];
};
type DashboardData = { counts: Record<string, number>; dealersTrained: number; avgScore: number; charts: Charts };

/* eslint-disable react-hooks/set-state-in-effect -- count-up updates state inside a
   requestAnimationFrame loop (async), which is the standard animation pattern. */
function useCountUp(target: number, dur = 1300, delay = 250) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (typeof document !== "undefined" && document.hidden) { setV(target); return; }
    let raf = 0, start = 0;
    const run = (t: number) => {
      if (!start) start = t;
      const p = Math.min(1, (t - start) / dur);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(run);
    };
    const to = setTimeout(() => { raf = requestAnimationFrame(run); }, delay);
    return () => { clearTimeout(to); cancelAnimationFrame(raf); };
  }, [target, dur, delay]);
  return v;
}
/* eslint-enable react-hooks/set-state-in-effect */

export default function DashboardPage() {
  const { company } = useCompany();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (!company) return;
    (async () => {
      try {
        const res = await fetch(`/api/dashboard?companyId=${company.id}`);
        const json = await res.json();
        if (res.ok) setData(json);
      } catch { /* renders with placeholders */ }
    })();
  }, [company]);

  const c = data?.counts;
  const charts = data?.charts;
  const dealerStatus = charts?.dealerStatus ?? [];
  const hasDealerStatus = dealerStatus.some((d) => d.value > 0);
  const dailyTrainings = charts?.dailyTrainings ?? [];
  const regionCompletion = charts?.regionCompletion ?? [];
  const recentCompletions = charts?.recentCompletions ?? [];
  const kpis = [
    { label: "Active Campaigns", value: c?.training_campaigns ?? 0, sub: "total launched", icon: Megaphone, color: "#b8512f" },
    { label: "Total Dealers", value: c?.dealers ?? 0, sub: "in network", icon: Users, color: "#d99a2b" },
    { label: "Training Modules", value: c?.training_modules ?? 0, sub: "AI-generated", icon: GraduationCap, color: "#1f7a6b" },
    { label: "Avg. Dealer Score", value: data?.avgScore ?? 0, suffix: "%", sub: "across dealers", icon: Trophy, color: "#6e2b27" },
  ];

  return (
    <motion.div
      initial="hidden" animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
      className="mx-auto flex max-w-[1120px] flex-col gap-4"
    >
      {/* Hero banner */}
      <motion.div
        variants={fadeUp} transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative overflow-hidden rounded-3xl px-7 py-7 text-white shadow-[0_16px_44px_rgba(110,43,39,0.30)]"
        style={{ background: "linear-gradient(120deg,#6e2b27,#883a2a 55%,#a8492c)", border: "1px solid rgba(232,201,143,0.30)" }}
      >
        <svg viewBox="0 0 240 200" className="pointer-events-none absolute -top-2.5 right-4 h-[calc(100%+20px)] opacity-[0.22]" fill="none" stroke="#e8c98f" strokeWidth="2.4">
          <path d="M40 200 L40 86 Q40 40 120 30 Q200 40 200 86 L200 200" />
          <path d="M58 200 L58 92 Q58 58 120 50 Q182 58 182 92 L182 200" />
          <path d="M120 50 L120 22 M104 34 Q120 10 136 34" />
        </svg>
        <div className="vk-float pointer-events-none absolute -right-3 -top-10 h-52 w-52 rounded-full" style={{ background: "radial-gradient(circle, rgba(232,201,143,0.32), transparent 66%)" }} />
        <div className="relative text-[12.5px] lowercase tracking-wide text-[rgba(255,236,210,0.72)]">today · live</div>
        <h2 className="relative mt-2 max-w-xl font-display text-[26px] font-medium leading-tight tracking-tight">
          <span className="text-[#f0c879]">{c ? c.dealers : "—"} dealers</span> in your network across{" "}
          <span className="text-[#f0c879]">{c ? c.training_modules : "—"}</span> training modules — ready to deploy.
        </h2>
      </motion.div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k, i) => <Kpi key={k.label} k={k} i={i} />)}
      </div>

      {/* Charts row 1 */}
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <GlassCard delay={0.42} title="Daily trainings" sub="Last 14 days">
          {dailyTrainings.length > 0
            ? <GlassLine data={dailyTrainings} />
            : <EmptyState height={200} text="No trainings completed yet" hint="Completions will chart here once dealers finish training." />}
        </GlassCard>
        <GlassCard delay={0.48} title="Dealer status" sub="By dealer status">
          {hasDealerStatus
            ? <div className="flex justify-center pt-2"><GlassDonut data={dealerStatus} /></div>
            : <EmptyState height={168} text="No dealer activity yet" hint="Assign a campaign to start tracking status." />}
        </GlassCard>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <GlassCard delay={0.54} title="Regional completion" sub="Completion by region">
          {regionCompletion.length > 0
            ? <GlassBars data={regionCompletion} />
            : <EmptyState height={190} text="No regional data yet" hint="Add dealers with regions to see this breakdown." />}
        </GlassCard>
        <GlassCard delay={0.6} title="Recent completions" sub="Latest passes">
          {recentCompletions.length > 0 ? (
            <div className="flex flex-col">
              {recentCompletions.map((r, i) => (
                <div key={`${r.name}-${i}`} className={`flex items-center gap-3 py-2.5 ${i ? "border-t border-black/[0.07]" : ""}`}>
                  <Avatar name={r.name} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-semibold text-vk-ink">{r.name}</div>
                    <div className="truncate text-[11.5px] text-vk-ink-700">{r.city ? `${r.city} · ` : ""}{r.module}</div>
                  </div>
                  <ScoreChip score={r.score} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState height={190} text="No completions yet" hint="Passed trainings will appear here." />
          )}
        </GlassCard>
      </div>
    </motion.div>
  );
}

function Kpi({ k, i }: { k: { label: string; value: number; suffix?: string; sub: string; icon: typeof Users; color: string }; i: number }) {
  const val = useCountUp(k.value, 1300, 250 + i * 120);
  const Icon = k.icon;
  return (
    <motion.div variants={fadeUp} transition={{ duration: 0.5, ease: "easeOut" }} className="glass sheen relative rounded-3xl p-5">
      <span className="absolute left-0 top-[18px] bottom-[18px] w-[3px] rounded" style={{ background: k.color }} />
      <div className="flex items-start justify-between">
        <div className="text-[12.5px] text-vk-ink-700">{k.label}</div>
        <span className="flex h-[34px] w-[34px] items-center justify-center rounded-xl" style={{ background: k.color + "1f", color: k.color }}>
          <Icon className="h-[17px] w-[17px]" />
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="font-display text-[32px] font-semibold leading-none tracking-tight text-vk-ink">
          {Math.round(val)}{k.suffix ?? ""}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-1 text-[11.5px] text-muted-foreground">
        <ArrowUpRight className="h-3 w-3 text-[color:var(--color-success)]" /> {k.sub}
      </div>
    </motion.div>
  );
}

function GlassCard({ children, title, sub, delay }: { children: React.ReactNode; title: string; sub?: string; delay: number }) {
  return (
    <motion.div variants={fadeUp} transition={{ duration: 0.5, ease: "easeOut", delay }} className="glass rounded-3xl p-5">
      <div className="mb-4">
        <h3 className="font-display text-[16.5px] font-semibold tracking-tight text-vk-ink">{title}</h3>
        {sub && <p className="mt-0.5 text-[12.5px] text-vk-ink-700">{sub}</p>}
      </div>
      {children}
    </motion.div>
  );
}

function GlassLine({ data, height = 200 }: { data: number[]; height?: number }) {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setDrawn(true)); return () => cancelAnimationFrame(r); }, []);
  const w = 620, h = height, pad = 26;
  const max = Math.max(...data) * 1.1, min = Math.min(...data) * 0.82;
  const xs = (i: number) => pad + (i * (w - pad * 2)) / (data.length - 1);
  const ys = (v: number) => h - pad - ((v - min) / (max - min)) * (h - pad * 2);
  const line = data.map((v, i) => `${i === 0 ? "M" : "L"}${xs(i).toFixed(1)} ${ys(v).toFixed(1)}`).join(" ");
  const area = `${line} L${xs(data.length - 1)} ${h - pad} L${xs(0)} ${h - pad} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" className="block">
      <defs>
        <linearGradient id="glA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b8512f" stopOpacity="0.20" /><stop offset="100%" stopColor="#b8512f" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="glS" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#c98a1e" /><stop offset="100%" stopColor="#b8512f" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={pad} x2={w - pad} y1={pad + g * (h - pad * 2)} y2={pad + g * (h - pad * 2)} stroke="rgba(0,0,0,0.06)" strokeWidth="1" />)}
      <path d={area} fill="url(#glA)" />
      <path d={line} fill="none" stroke="url(#glS)" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round"
        pathLength={1} strokeDasharray="1" strokeDashoffset={drawn ? 0 : 1} style={{ transition: "stroke-dashoffset 1.6s var(--ease-out) .3s" }} />
      <circle cx={xs(data.length - 1)} cy={ys(data[data.length - 1])} r="5" fill="#b8512f" stroke="#fff" strokeWidth="2.5" />
    </svg>
  );
}

function GlassDonut({ data, size = 168, thickness = 24 }: { data: { name: string; value: number; color: string }[]; size?: number; thickness?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2, cc = size / 2, circ = 2 * Math.PI * r;
  // Pre-compute each segment's start offset (no in-render mutation).
  const offsets = data.map((_, i) => data.slice(0, i).reduce((s, d) => s + (d.value / total) * circ, 0));
  return (
    <div className="flex items-center gap-6">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={cc} cy={cc} r={r} fill="none" stroke="rgba(0,0,0,0.07)" strokeWidth={thickness} />
        {data.map((d, i) => {
          const len = (d.value / total) * circ;
          return <circle key={i} cx={cc} cy={cc} r={r} fill="none" stroke={d.color} strokeWidth={thickness} strokeDasharray={`${len} ${circ}`} strokeDashoffset={-offsets[i]} />;
        })}
      </svg>
      <div className="flex flex-col gap-3">
        {data.map((d) => (
          <div key={d.name} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded" style={{ background: d.color }} />
            <span className="text-[13px] text-vk-ink-700">{d.name}</span>
            <span className="ml-auto font-display text-[13px] font-semibold text-vk-ink">{Math.round((d.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GlassBars({ data }: { data: { name: string; value: number }[] }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 350); return () => clearTimeout(t); }, []);
  const max = Math.max(...data.map((d) => d.value)) * 1.12;
  return (
    <div className="flex h-[190px] items-end gap-[18px] pt-2.5">
      {data.map((d, i) => {
        const top = d.value >= 75;
        return (
          <div key={d.name} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <span className="font-display text-[11.5px] font-semibold text-vk-ink">{d.value}%</span>
            <div className="relative w-full max-w-[46px] rounded-[10px]"
              style={{
                height: on ? `${(d.value / max) * 100}%` : 0,
                background: top ? "linear-gradient(180deg,#d99a2b,#b8512f)" : "linear-gradient(180deg, rgba(184,81,47,0.32), rgba(184,81,47,0.15))",
                transition: `height 1s var(--ease-out) ${i * 0.08}s`,
              }}
            >
              {top && <span className="absolute -top-[3px] left-0 right-0 h-1 rounded" style={{ background: "#6e2b27" }} />}
            </div>
            <span className="text-[11.5px] text-vk-ink-700">{d.name}</span>
          </div>
        );
      })}
    </div>
  );
}

function ScoreChip({ score }: { score: number }) {
  const [bg, fg] = score >= 80
    ? ["var(--color-success-soft)", "var(--color-success)"]
    : score >= 70
    ? ["var(--color-warning-soft)", "var(--color-warning)"]
    : ["var(--color-destructive-soft)", "var(--color-destructive)"];
  return <span className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold" style={{ background: bg, color: fg }}>{score}%</span>;
}

function EmptyState({ text, hint, height = 190 }: { text: string; hint?: string; height?: number }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 text-center" style={{ minHeight: height }}>
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/[0.04] text-vk-ink-700">
        <Inbox className="h-5 w-5" />
      </span>
      <p className="text-[13.5px] font-semibold text-vk-ink">{text}</p>
      {hint && <p className="max-w-[240px] text-[11.5px] text-vk-ink-700">{hint}</p>}
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const ini = name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  return <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-full bg-vk-ink font-display text-[12px] font-semibold text-white">{ini}</span>;
}
