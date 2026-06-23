"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Megaphone, Users, Calendar, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { useCompany } from "@/lib/company-context";

type Campaign = {
  id: string;
  title: string;
  total_dealers_targeted: number;
  total_completed: number;
  total_passed: number;
  average_score: number;
  deadline: string | null;
  status: "scheduled" | "active" | "completed" | "cancelled";
  target_regions: string[] | null;
  target_states: string[] | null;
  training_modules?: { title: string; products?: { name: string } | null } | null;
};

const statusConfig: Record<string, { label: string; variant: "secondary" | "success" | "default" | "destructive" }> = {
  scheduled: { label: "Scheduled", variant: "secondary" },
  active: { label: "Active", variant: "success" },
  completed: { label: "Completed", variant: "default" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export default function CampaignsPage() {
  const { company } = useCompany();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/campaigns?companyId=${company.id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load campaigns");
        setCampaigns(data.campaigns ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load campaigns");
      } finally {
        setLoading(false);
      }
    })();
  }, [company]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Campaigns</h1>
        <p className="text-muted-foreground">
          Training deployment for {company?.name ?? "your company"}
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading campaigns…
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      ) : campaigns.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          No campaigns yet. Open a training module and click “Launch Campaign”.
        </p>
      ) : (
        <div className="space-y-4">
          {campaigns.map((camp) => {
            const targeted = camp.total_dealers_targeted || 0;
            const completed = camp.total_completed || 0;
            const completionRate = targeted > 0 ? Math.round((completed / targeted) * 100) : 0;
            const passRate = completed > 0 ? Math.round(((camp.total_passed || 0) / completed) * 100) : 0;
            const daysLeft = camp.deadline
              ? Math.max(0, Math.ceil((new Date(camp.deadline).getTime() - Date.now()) / 86400000))
              : 0;
            const sc = statusConfig[camp.status] ?? { label: camp.status, variant: "secondary" as const };
            const regions = [...(camp.target_regions ?? []), ...(camp.target_states ?? [])];

            return (
              <Link key={camp.id} href={`/campaigns/${camp.id}`}>
                <Card className="transition-shadow hover:shadow-md cursor-pointer">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-start gap-3">
                        <div className="rounded-lg bg-primary/10 p-2 text-primary">
                          <Megaphone className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold">{camp.title}</h3>
                            <Badge variant={sc.variant}>{sc.label}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {camp.training_modules?.products?.name || camp.training_modules?.title || ""}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {targeted} targeted
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {camp.status === "active" ? `${daysLeft} days left` : "Ended"}
                            </span>
                            {regions.length > 0 && <span>{regions.join(", ")}</span>}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Completion</span>
                        <span className="font-medium">{completed}/{targeted} ({completionRate}%)</span>
                      </div>
                      <Progress value={completionRate} className="h-2" />
                    </div>

                    <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t">
                      <div className="text-center">
                        <p className="text-lg font-bold">{completionRate}%</p>
                        <p className="text-xs text-muted-foreground">Completion</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold">{passRate}%</p>
                        <p className="text-xs text-muted-foreground">Pass Rate</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold">{camp.average_score || 0}%</p>
                        <p className="text-xs text-muted-foreground">Avg Score</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
