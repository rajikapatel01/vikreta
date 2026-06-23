"use client";

// Company selector — the entry point. Pick a company to enter its scoped dashboard.

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCompany } from "@/lib/company-context";
import { Building2, Users, GraduationCap, Megaphone, Package, Loader2, AlertCircle, ChevronRight, Plus } from "lucide-react";

type CompanyCard = {
  id: string;
  name: string;
  industry: string;
  primary_color: string | null;
  product_count: number;
  dealer_count: number;
  module_count: number;
  campaign_count: number;
};

const industryLabel: Record<string, string> = {
  paints: "Paints",
  electronics: "Electronics",
  building_materials: "Building Materials",
  other: "Other",
};

export default function CompaniesPage() {
  const router = useRouter();
  const { setCompany } = useCompany();
  const [companies, setCompanies] = useState<CompanyCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/companies");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load companies");
        setCompanies(data.companies ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load companies");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const choose = (c: CompanyCard) => {
    setCompany({ id: c.id, name: c.name });
    router.push("/");
  };

  // Create-company dialog state.
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", industry: "paints", primary_color: "#6e2b27" });

  const createCompany = async () => {
    if (!draft.name.trim()) {
      setCreateError("Company name is required");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create company");
      // Enter the brand-new company straight away so the user can start adding products.
      setCompany({ id: data.company.id, name: data.company.name });
      router.push("/products/new");
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create company");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mx-auto max-w-4xl px-6 py-16">
        <div className="mb-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold">
            VK
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold tracking-tight">Select a company</h1>
            <p className="text-muted-foreground">Choose a company to manage its products, training, campaigns and dealers.</p>
          </div>
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); setCreateError(null); }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-1.5 h-4 w-4" /> New company
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create a company</DialogTitle>
                <DialogDescription>
                  Set up a new brand. You&apos;ll add its first product right after.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="company-name">Company name</Label>
                  <Input
                    id="company-name"
                    placeholder="e.g., Asian Paints"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && !creating && createCompany()}
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Industry</Label>
                    <Select value={draft.industry} onValueChange={(v) => setDraft({ ...draft, industry: v })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="paints">Paints</SelectItem>
                        <SelectItem value="electronics">Electronics</SelectItem>
                        <SelectItem value="building_materials">Building Materials</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="company-color">Brand color</Label>
                    <div className="flex items-center gap-2">
                      <input
                        id="company-color"
                        type="color"
                        value={draft.primary_color}
                        onChange={(e) => setDraft({ ...draft, primary_color: e.target.value })}
                        className="h-10 w-12 cursor-pointer rounded-md border bg-transparent p-1"
                      />
                      <Input
                        value={draft.primary_color}
                        onChange={(e) => setDraft({ ...draft, primary_color: e.target.value })}
                        className="font-mono text-sm"
                      />
                    </div>
                  </div>
                </div>
                {createError && (
                  <p className="flex items-center gap-1.5 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4" /> {createError}
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)} disabled={creating}>Cancel</Button>
                <Button onClick={createCompany} disabled={creating}>
                  {creating ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Creating…</> : "Create & add product"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading companies…
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" /> {error}
          </div>
        ) : companies.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">No companies found. Seed the database first.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {companies.map((c) => (
              <Card
                key={c.id}
                onClick={() => choose(c)}
                className="cursor-pointer transition-shadow hover:shadow-md"
              >
                <CardContent className="p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: c.primary_color || "#0f172a" }}
                      >
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="font-semibold leading-tight">{c.name}</h2>
                        <p className="text-xs text-muted-foreground">{industryLabel[c.industry] ?? c.industry}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="grid grid-cols-4 gap-2 border-t pt-4 text-center">
                    <Stat icon={Package} value={c.product_count} label="Products" />
                    <Stat icon={GraduationCap} value={c.module_count} label="Modules" />
                    <Stat icon={Megaphone} value={c.campaign_count} label="Campaigns" />
                    <Stat icon={Users} value={c.dealer_count} label="Dealers" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ icon: Icon, value, label }: { icon: typeof Package; value: number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <span className="text-base font-bold">{value}</span>
      <span className="text-[10px] text-muted-foreground">{label}</span>
    </div>
  );
}
