"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, MessageSquare, Clock, Eye, Loader2, AlertCircle } from "lucide-react";
import { useCompany } from "@/lib/company-context";

type ModuleRow = {
  id: string;
  title: string;
  language: string;
  total_topics: number;
  total_questions: number;
  status: "draft" | "active" | "archived";
  estimated_duration_mins: number;
  products?: { name: string } | null;
};

const statusConfig: Record<string, { label: string; variant: "secondary" | "success" | "outline" }> = {
  draft: { label: "Draft", variant: "secondary" },
  active: { label: "Active", variant: "success" },
  archived: { label: "Archived", variant: "outline" },
};

const langLabel: Record<string, string> = { hi: "Hindi", en: "English", hinglish: "Hinglish" };

export default function TrainingPage() {
  const { company } = useCompany();
  const [modules, setModules] = useState<ModuleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/training?companyId=${company.id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load modules");
        setModules(data.modules ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load modules");
      } finally {
        setLoading(false);
      }
    })();
  }, [company]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Training Modules</h1>
        <p className="text-muted-foreground">AI-generated training content for your products</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading modules…
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      ) : modules.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          No training modules yet. Open a product and click “Generate Training Module”.
        </p>
      ) : (
        <div className="space-y-4">
          {modules.map((mod) => {
            const sc = statusConfig[mod.status] ?? { label: mod.status, variant: "secondary" as const };
            return (
              <Link key={mod.id} href={`/training/${mod.id}`}>
                <Card className="transition-shadow hover:shadow-md cursor-pointer">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4">
                        <div className="rounded-lg bg-primary/10 p-2.5 text-primary">
                          <GraduationCap className="h-6 w-6" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">{mod.title}</h3>
                            <Badge variant={sc.variant}>{sc.label}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{mod.products?.name ?? ""}</p>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
                            <span className="flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" />
                              {mod.total_topics} topics, {mod.total_questions} questions
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              ~{mod.estimated_duration_mins} min
                            </span>
                            <span className="flex items-center gap-1">
                              <Eye className="h-3 w-3" />
                              {langLabel[mod.language] ?? mod.language}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">View</Button>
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
