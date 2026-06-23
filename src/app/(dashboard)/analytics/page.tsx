"use client";

import { useEffect, useState } from "react";
import { useCompany } from "@/lib/company-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { TrendingUp, Users, Inbox, Loader2 } from "lucide-react";

type Analytics = {
  monthlyTrend: { month: string; completions: number; avgScore: number }[];
  regionPerformance: { region: string; dealers: number; avgScore: number }[];
  productEffectiveness: { product: string; completionRate: number; passRate: number; avgScore: number }[];
  performanceTiers: { tier: string; count: number; pct: number; color: string }[];
  timeAnalysis: { hour: string; completions: number }[];
};

function Empty({ text, hint }: { text: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Inbox className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold">{text}</p>
      {hint && <p className="max-w-sm text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function AnalyticsPage() {
  const { company } = useCompany();
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!company) return;
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/analytics?companyId=${company.id}`);
        const json = await res.json();
        if (res.ok) setData(json);
      } catch { /* renders empty-states */ } finally {
        setLoading(false);
      }
    })();
  }, [company]);

  const monthlyTrend = data?.monthlyTrend ?? [];
  const regionPerformance = data?.regionPerformance ?? [];
  const productEffectiveness = data?.productEffectiveness ?? [];
  const performanceTiers = data?.performanceTiers ?? [];
  const timeAnalysis = data?.timeAnalysis ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
        <p className="text-muted-foreground">
          Deep insights into {company ? company.name : "your"} dealer training program
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading analytics…
        </div>
      ) : (
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="regions">Regions</TabsTrigger>
          <TabsTrigger value="time">Time Analysis</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Training Completion Trend
              </CardTitle>
              <CardDescription>Monthly completions and average scores (last 6 months)</CardDescription>
            </CardHeader>
            <CardContent>
              {monthlyTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis yAxisId="left" fontSize={12} />
                    <YAxis yAxisId="right" orientation="right" fontSize={12} domain={[0, 100]} />
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="completions" stroke="var(--color-primary)" strokeWidth={2} name="Completions" />
                    <Line yAxisId="right" type="monotone" dataKey="avgScore" stroke="#22c55e" strokeWidth={2} name="Avg Score %" strokeDasharray="5 5" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Empty text="No completed trainings yet" hint="Once dealers finish training, monthly trends will appear here." />
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Product Training Effectiveness</CardTitle>
                <CardDescription>Completion and pass rate per product</CardDescription>
              </CardHeader>
              <CardContent>
                {productEffectiveness.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={productEffectiveness} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" domain={[0, 100]} fontSize={11} />
                      <YAxis type="category" dataKey="product" fontSize={11} width={90} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="completionRate" fill="var(--color-primary)" name="Completion %" radius={[0, 3, 3, 0]} />
                      <Bar dataKey="passRate" fill="#22c55e" name="Pass Rate %" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty text="No product training data" hint="Assign product training to dealers to measure effectiveness." />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Dealer Performance Tiers
                </CardTitle>
                <CardDescription>Dealers grouped by average score</CardDescription>
              </CardHeader>
              <CardContent>
                {performanceTiers.length > 0 ? (
                  <div className="space-y-3 pt-2">
                    {performanceTiers.map((tier) => (
                      <div key={tier.tier} className="flex items-center gap-4">
                        <div className="w-44 text-sm font-medium">{tier.tier}</div>
                        <div className="flex flex-1 items-center gap-2">
                          <div className="h-6 flex-1 overflow-hidden rounded-full bg-muted">
                            <div className={`h-full ${tier.color} rounded-full`} style={{ width: `${tier.pct}%` }} />
                          </div>
                          <span className="w-16 text-right text-sm font-medium">{tier.count} ({tier.pct}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty text="No dealer scores yet" hint="Tiers appear once dealers complete tests." />
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="regions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Region-wise Performance</CardTitle>
              <CardDescription>Average score and dealer count per region</CardDescription>
            </CardHeader>
            <CardContent>
              {regionPerformance.length > 0 ? (
                <div className="space-y-4">
                  {regionPerformance.map((r) => (
                    <div key={r.region} className="rounded-lg border p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold">{r.region}</h3>
                          <p className="text-xs text-muted-foreground">{r.dealers} dealers</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold">{r.avgScore}%</p>
                          <p className="text-[10px] text-muted-foreground">Avg Score</p>
                        </div>
                      </div>
                      <Progress value={r.avgScore} className="h-2" />
                    </div>
                  ))}
                </div>
              ) : (
                <Empty text="No regional data yet" hint="Add dealers with a region to see this breakdown." />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="time" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Best Time for Training</CardTitle>
              <CardDescription>When dealers actually complete training</CardDescription>
            </CardHeader>
            <CardContent>
              {timeAnalysis.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={timeAnalysis}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="hour" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="completions" fill="var(--color-primary)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Empty text="No completion times yet" hint="The best-time-of-day chart fills in as dealers complete training." />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      )}
    </div>
  );
}
