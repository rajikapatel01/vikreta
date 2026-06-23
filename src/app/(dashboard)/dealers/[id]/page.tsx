"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Phone, MapPin, Store, Trophy, Loader2, AlertCircle, Languages, Megaphone } from "lucide-react";

type Assignment = {
  id: string;
  status: string;
  call_status: string | null;
  test_status: string | null;
  test_score: number | null;
  score: number | null;
  invited_at: string | null;
  completed_at: string | null;
  training_campaigns?: { title: string } | null;
  training_modules?: { title: string; products?: { name: string } | null } | null;
};
type Dealer = {
  full_name: string; phone: string; shop_name: string | null; city: string; state: string;
  region: string | null; dealer_code: string | null; dealer_type: string; preferred_language: string;
  is_active: boolean; total_trainings_completed: number; average_score: number;
};

const langLabel: Record<string, string> = { hi: "Hindi", en: "English", hinglish: "Hinglish" };

function statusBadge(s: string) {
  const map: Record<string, "success" | "destructive" | "warning" | "secondary"> = {
    passed: "success", failed: "destructive", in_progress: "warning",
    invited: "secondary", completed: "success", pending: "secondary",
  };
  return <Badge variant={map[s] ?? "secondary"} className="capitalize">{s.replace("_", " ")}</Badge>;
}

export default function DealerDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const [dealer, setDealer] = useState<Dealer | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const res = await fetch(`/api/dealers/${id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load dealer");
        setDealer(data.dealer);
        setAssignments(data.assignments ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load dealer");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading dealer…</div>;
  }
  if (error || !dealer) {
    return (
      <div className="space-y-4">
        <Link href="/dealers"><Button variant="ghost" size="sm"><ArrowLeft className="mr-2 h-4 w-4" />Back to dealers</Button></Link>
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"><AlertCircle className="h-4 w-4" /> {error || "Dealer not found"}</div>
      </div>
    );
  }

  const callDone = (s: string | null) => s != null && ["done", "completed"].includes(s);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dealers"><Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{dealer.full_name}</h1>
            <Badge variant={dealer.is_active ? "success" : "secondary"}>{dealer.is_active ? "Active" : "Inactive"}</Badge>
          </div>
          <p className="text-muted-foreground">{dealer.dealer_code || dealer.dealer_type}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
            <Info icon={Phone} label="Phone" value={dealer.phone} />
            <Info icon={Store} label="Shop" value={dealer.shop_name || "—"} />
            <Info icon={MapPin} label="Location" value={`${dealer.city}, ${dealer.state}`} />
            <Info icon={Languages} label="Language" value={langLabel[dealer.preferred_language] ?? dealer.preferred_language} />
            <Info icon={Trophy} label="Avg. Score" value={dealer.average_score ? `${dealer.average_score}%` : "—"} />
            <Info icon={Megaphone} label="Trainings completed" value={String(dealer.total_trainings_completed ?? 0)} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Training status</CardTitle><CardDescription>Across all campaigns</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Assignments" value={assignments.length} />
            <Row label="Call received" value={assignments.filter((a) => callDone(a.call_status)).length} />
            <Row label="Call pending" value={assignments.filter((a) => !callDone(a.call_status)).length} />
            <Row label="Tests completed" value={assignments.filter((a) => a.test_status === "completed").length} />
            <Row label="Passed" value={assignments.filter((a) => a.status === "passed").length} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Assignments</CardTitle><CardDescription>Call &amp; test status per campaign</CardDescription></CardHeader>
        <CardContent className="p-0">
          {assignments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No campaign assignments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left">
                    <th className="px-4 py-3 font-medium">Campaign / Product</th>
                    <th className="px-4 py-3 font-medium">Call</th>
                    <th className="px-4 py-3 font-medium">Test</th>
                    <th className="px-4 py-3 text-center font-medium">Score</th>
                    <th className="px-4 py-3 text-center font-medium">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((a) => (
                    <tr key={a.id} className="border-b hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{a.training_modules?.products?.name || a.training_modules?.title || "—"}</div>
                        <div className="text-xs text-muted-foreground">{a.training_campaigns?.title || "—"}</div>
                      </td>
                      <td className="px-4 py-3">{callDone(a.call_status) ? statusBadge("completed") : statusBadge(a.call_status || "pending")}</td>
                      <td className="px-4 py-3">{statusBadge(a.test_status || "pending")}</td>
                      <td className="px-4 py-3 text-center">{a.score != null ? `${a.score}%` : "—"}</td>
                      <td className="px-4 py-3 text-center">{statusBadge(a.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Phone; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 text-muted-foreground" />
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-medium">{value}</div>
      </div>
    </div>
  );
}
function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-display font-semibold">{value}</span>
    </div>
  );
}
