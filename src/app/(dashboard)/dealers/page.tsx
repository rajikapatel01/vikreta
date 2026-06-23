"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Upload, Download, Phone, MapPin, Trophy, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { AddDealerDialog } from "@/components/dealer/add-dealer-dialog";
import { useCompany } from "@/lib/company-context";

type DealerRow = {
  id: string;
  full_name: string;
  phone: string;
  shop_name: string | null;
  city: string;
  state: string;
  region: string | null;
  total_trainings_completed: number;
  average_score: number;
  is_active: boolean;
  last_trained_at: string | null;
};

function getScoreColor(score: number) {
  if (score >= 70) return "text-green-600 bg-green-50";
  if (score >= 50) return "text-yellow-600 bg-yellow-50";
  if (score > 0) return "text-red-600 bg-red-50";
  return "text-muted-foreground bg-muted";
}

export default function DealersPage() {
  const [search, setSearch] = useState("");
  const [regionFilter, setRegionFilter] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");
  const { company } = useCompany();
  const [dealers, setDealers] = useState<DealerRow[]>([]);
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    setLoading(true);
    (async () => {
      try {
        const [dRes, sRes] = await Promise.all([
          fetch(`/api/dealers?companyId=${company.id}`),
          fetch(`/api/dealers/summary?companyId=${company.id}`),
        ]);
        const data = await dRes.json();
        if (!dRes.ok) throw new Error(data.error || "Failed to load dealers");
        setDealers(data.dealers ?? []);
        if (sRes.ok) setSummary(await sRes.json());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load dealers");
      } finally {
        setLoading(false);
      }
    })();
  }, [company]);

  const filtered = dealers.filter((d) => {
    const matchesSearch =
      d.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (d.shop_name || "").toLowerCase().includes(search.toLowerCase()) ||
      d.city.toLowerCase().includes(search.toLowerCase()) ||
      d.phone.includes(search);
    const matchesRegion = regionFilter === "all" || d.region === regionFilter;
    const matchesState = stateFilter === "all" || d.state === stateFilter;
    return matchesSearch && matchesRegion && matchesState;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dealers</h1>
          <p className="text-muted-foreground">{dealers.length} dealers in your network</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              const headers = ["Name", "Phone", "Shop", "City", "State", "Region", "Trainings", "Avg Score", "Status"];
              const rows = filtered.map((d) => [
                d.full_name, d.phone, d.shop_name, d.city, d.state, d.region,
                d.total_trainings_completed, d.average_score, d.is_active ? "Active" : "Inactive",
              ]);
              const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
              const blob = new Blob([csv], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "dealers-export.csv";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Link href="/dealers/import">
            <Button variant="outline">
              <Upload className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
          </Link>
          <AddDealerDialog />
        </div>
      </div>

      {/* Training status summary */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Assigned", value: summary.assigned, color: "text-vk-ink" },
            { label: "Call received", value: summary.callReceived, color: "text-vk-teal" },
            { label: "Call pending", value: summary.callPending, color: "text-vk-gold" },
            { label: "Test done", value: summary.testCompleted, color: "text-vk-terracotta" },
            { label: "Passed", value: summary.passed, color: "text-[color:var(--color-success)]" },
            { label: "Failed", value: summary.failed, color: "text-[color:var(--color-destructive)]" },
          ].map((s) => (
            <div key={s.label} className="glass rounded-2xl p-3.5">
              <div className={`font-display text-2xl font-semibold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name, shop, city, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Region" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Regions</SelectItem>
            <SelectItem value="North">North</SelectItem>
            <SelectItem value="South">South</SelectItem>
            <SelectItem value="East">East</SelectItem>
            <SelectItem value="West">West</SelectItem>
          </SelectContent>
        </Select>
        <Select value={stateFilter} onValueChange={setStateFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="State" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All States</SelectItem>
            {[...new Set(dealers.map((d) => d.state))].sort().map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Dealer Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading dealers…
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      ) : (
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium">Dealer</th>
                  <th className="px-4 py-3 text-left font-medium">Location</th>
                  <th className="px-4 py-3 text-center font-medium">Trainings</th>
                  <th className="px-4 py-3 text-center font-medium">Avg Score</th>
                  <th className="px-4 py-3 text-left font-medium">Last Trained</th>
                  <th className="px-4 py-3 text-center font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.id} className="border-b hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/dealers/${d.id}`} className="hover:underline">
                        <div>
                          <p className="font-medium">{d.full_name}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {d.phone}
                          </p>
                          {d.shop_name && (
                            <p className="text-xs text-muted-foreground">{d.shop_name}</p>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-sm">
                        <MapPin className="h-3 w-3 text-muted-foreground" />
                        {d.city}, {d.state}
                      </div>
                      <p className="text-xs text-muted-foreground">{d.region}</p>
                    </td>
                    <td className="px-4 py-3 text-center">{d.total_trainings_completed}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", getScoreColor(d.average_score))}>
                        <Trophy className="h-3 w-3" />
                        {d.average_score > 0 ? `${d.average_score}%` : "N/A"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {d.last_trained_at
                        ? new Date(d.last_trained_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
                        : "Never"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={d.is_active ? "success" : "secondary"}>
                        {d.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
