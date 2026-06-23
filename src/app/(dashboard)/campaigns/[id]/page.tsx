"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { IndiaMap } from "@/components/dashboard/india-map";
import {
  ArrowLeft, Users, CheckCircle2, Clock, Trophy, Send, Download,
  BarChart3, MapPin, Inbox, Loader2,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from "recharts";

type CampaignDetail = {
  campaign: {
    id: string;
    title: string;
    product: string;
    status: string;
    deadline: string | null;
    totals: { targeted: number; invited: number; started: number; completed: number; passed: number; averageScore: number };
  };
  scoreDistribution: { range: string; count: number }[];
  regionLeaderboard: { region: string; completion: number; dealers: number }[];
  stateMapData: Record<string, { name: string; completion: number; dealers: number }>;
  dealerStatuses: { name: string; city: string; status: string; score: number | null }[];
};

const statusBadgeConfig: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "secondary" | "default" }> = {
  passed: { label: "Passed", variant: "success" },
  failed: { label: "Failed", variant: "destructive" },
  in_progress: { label: "In Progress", variant: "warning" },
  started: { label: "Started", variant: "warning" },
  seen: { label: "Seen", variant: "secondary" },
  invited: { label: "Invited", variant: "secondary" },
  pending: { label: "Pending", variant: "secondary" },
  expired: { label: "Expired", variant: "destructive" },
  completed: { label: "Completed", variant: "default" },
};

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-center text-muted-foreground">
      <Inbox className="h-6 w-6" />
      <p className="text-sm font-medium">{text}</p>
    </div>
  );
}

export default function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<CampaignDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/campaigns/${id}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load campaign");
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load campaign");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading campaign…
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link href="/campaigns"><Button variant="ghost" size="sm"><ArrowLeft className="mr-2 h-4 w-4" /> Back to campaigns</Button></Link>
        <Empty text={error || "Campaign not found"} />
      </div>
    );
  }

  const { campaign, scoreDistribution, regionLeaderboard, stateMapData, dealerStatuses } = data;
  const t = campaign.totals;
  const completionPct = t.targeted ? Math.round((t.completed / t.targeted) * 100) : 0;
  const hasScores = scoreDistribution.some((s) => s.count > 0);
  const hasStates = Object.keys(stateMapData).length > 0;
  const statusLabel = statusBadgeConfig[campaign.status]?.label ?? campaign.status;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/campaigns">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight">{campaign.title}</h1>
              <Badge variant={statusBadgeConfig[campaign.status]?.variant ?? "secondary"}>{statusLabel}</Badge>
            </div>
            <p className="text-muted-foreground">{campaign.product}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export Report
          </Button>
          <Button>
            <Send className="mr-2 h-4 w-4" />
            Send Reminder
          </Button>
        </div>
      </div>

      {/* Big Numbers */}
      <div className="grid gap-4 grid-cols-5">
        {[
          { label: "Targeted", value: t.targeted, icon: Users, color: "bg-blue-100 text-blue-600" },
          { label: "Invited", value: t.invited, icon: Send, color: "bg-purple-100 text-purple-600" },
          { label: "Started", value: t.started, icon: Clock, color: "bg-orange-100 text-orange-600" },
          { label: "Completed", value: t.completed, icon: CheckCircle2, color: "bg-green-100 text-green-600" },
          { label: "Passed", value: t.passed, icon: Trophy, color: "bg-yellow-100 text-yellow-600" },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4 text-center">
              <div className={`inline-flex rounded-lg p-2 mb-2 ${stat.color}`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Progress Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="font-medium">Overall Completion</span>
            <span className="font-bold text-primary">{completionPct}%</span>
          </div>
          <Progress value={completionPct} className="h-3" />
          <p className="text-xs text-muted-foreground mt-2">
            {Math.max(0, t.targeted - t.completed)} dealers remaining
            {campaign.deadline ? ` · Deadline: ${new Date(campaign.deadline).toLocaleDateString("en-IN")}` : ""}
          </p>
        </CardContent>
      </Card>

      {/* Map + Region Leaderboard */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              State-wise Completion
            </CardTitle>
            <CardDescription>Completion rate by state</CardDescription>
          </CardHeader>
          <CardContent>
            {hasStates ? <IndiaMap stateData={stateMapData} /> : <Empty text="No state-level activity yet" />}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* Region Leaderboard */}
          <Card>
            <CardHeader>
              <CardTitle>Region Leaderboard</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {regionLeaderboard.length === 0 && <Empty text="No regional data yet" />}
              {regionLeaderboard.map((r, i) => (
                <div key={r.region} className="flex items-center gap-3">
                  <span className="text-lg font-bold text-muted-foreground w-6">#{i + 1}</span>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium">{r.region}</span>
                      <span>{r.completion}%</span>
                    </div>
                    <Progress value={r.completion} className="h-1.5" />
                  </div>
                  <span className="text-xs text-muted-foreground">{r.dealers} dealers</span>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Score Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Score Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              {hasScores ? (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={scoreDistribution}>
                    <XAxis dataKey="range" fontSize={11} />
                    <YAxis fontSize={11} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="var(--color-primary)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Empty text="No scores yet" />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dealer Status Table */}
      <Card>
        <CardHeader>
          <CardTitle>Individual Dealer Status</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {dealerStatuses.length === 0 ? (
            <div className="p-6"><Empty text="No dealers assigned to this campaign yet" /></div>
          ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left font-medium">Dealer</th>
                <th className="px-4 py-3 text-left font-medium">City</th>
                <th className="px-4 py-3 text-center font-medium">Status</th>
                <th className="px-4 py-3 text-center font-medium">Score</th>
              </tr>
            </thead>
            <tbody>
              {dealerStatuses.map((d, i) => {
                const config = statusBadgeConfig[d.status] || statusBadgeConfig.pending;
                return (
                  <tr key={i} className="border-b">
                    <td className="px-4 py-3 font-medium">{d.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{d.city}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={config.variant}>{config.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-center font-medium">
                      {d.score !== null ? `${d.score}%` : "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
