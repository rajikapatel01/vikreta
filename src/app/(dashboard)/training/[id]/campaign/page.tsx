"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Megaphone, Users, MapPin, Calendar, Loader2, AlertCircle } from "lucide-react";
import { useCompany } from "@/lib/company-context";

const regions = ["North", "South", "East", "West", "Central"];
const states = [
  "Uttar Pradesh", "Rajasthan", "Maharashtra", "Tamil Nadu", "Karnataka",
  "Gujarat", "Madhya Pradesh", "Bihar", "West Bengal", "Delhi",
];
const dealerTypes = ["retail", "wholesale", "distributor", "sub_dealer"];

type DealerLite = {
  region: string | null;
  state: string;
  dealer_type: string;
  is_active: boolean;
};

export default function CreateCampaignPage() {
  const params = useParams<{ id: string }>();
  const moduleId = params?.id ?? "";
  const router = useRouter();
  const { company } = useCompany();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moduleTitle, setModuleTitle] = useState("Training Module");
  const [dealers, setDealers] = useState<DealerLite[]>([]);

  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [deadline, setDeadline] = useState("");
  const [title, setTitle] = useState("");
  const [reminder, setReminder] = useState("daily");

  // Load the real module + company dealers (for an accurate reach preview).
  useEffect(() => {
    if (!moduleId) return;
    (async () => {
      try {
        const res = await fetch(`/api/training/${moduleId}`);
        const data = await res.json();
        if (res.ok && data.module) {
          const name = data.module.products?.name || data.module.title;
          setModuleTitle(data.module.title);
          setTitle((t) => t || `${name} Training`);
        }
      } catch {
        // keep defaults
      }
    })();
  }, [moduleId]);

  useEffect(() => {
    if (!company) return;
    (async () => {
      try {
        const res = await fetch(`/api/dealers?companyId=${company.id}`);
        const data = await res.json();
        if (res.ok) setDealers(data.dealers ?? []);
      } catch {
        // reach preview falls back to 0
      }
    })();
  }, [company]);

  // Accurate reach — mirrors the filter logic in /api/campaigns/launch.
  const estimatedDealers = dealers.filter(
    (d) =>
      d.is_active &&
      (selectedRegions.length === 0 || (d.region != null && selectedRegions.includes(d.region))) &&
      (selectedStates.length === 0 || selectedStates.includes(d.state)) &&
      (selectedTypes.length === 0 || selectedTypes.includes(d.dealer_type))
  ).length;

  const toggle = (val: string, list: string[], set: (v: string[]) => void) =>
    set(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);

  const handleLaunch = async () => {
    if (!company || !moduleId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/campaigns/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId,
          companyId: company.id,
          title: title || `${moduleTitle} Campaign`,
          targetRegions: selectedRegions,
          targetStates: selectedStates,
          targetDealerTypes: selectedTypes,
          deadline: deadline || null,
          reminderFrequency: reminder,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Launch failed");
      router.push("/campaigns");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Launch failed");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/training/${moduleId}`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Launch Campaign</h1>
          <p className="text-muted-foreground">{moduleTitle} · {company?.name ?? ""}</p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5" />
            Campaign Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Campaign Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. SmartCare Launch — Q2" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Calendar className="h-3 w-3" /> Deadline
              </Label>
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Reminder Frequency</Label>
              <Select value={reminder} onValueChange={setReminder}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="alternate_days">Alternate Days</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="none">None</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Target Dealers
          </CardTitle>
          <CardDescription>Leave all empty to target every active dealer</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Regions</Label>
            <div className="flex flex-wrap gap-2">
              {regions.map((r) => (
                <Badge key={r} variant={selectedRegions.includes(r) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggle(r, selectedRegions, setSelectedRegions)}>{r}</Badge>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>States</Label>
            <div className="flex flex-wrap gap-2">
              {states.map((s) => (
                <Badge key={s} variant={selectedStates.includes(s) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggle(s, selectedStates, setSelectedStates)}>{s}</Badge>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Dealer Types</Label>
            <div className="flex flex-wrap gap-2">
              {dealerTypes.map((t) => (
                <Badge key={t} variant={selectedTypes.includes(t) ? "default" : "outline"} className="cursor-pointer capitalize" onClick={() => toggle(t, selectedTypes, setSelectedTypes)}>{t.replace("_", " ")}</Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reach preview (accurate — matches launch filter logic) */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" />
            <div>
              <p className="text-2xl font-bold">{estimatedDealers}</p>
              <p className="text-sm text-muted-foreground">active dealers will receive this training</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleLaunch} disabled={loading || !company || estimatedDealers === 0} className="w-full" size="lg">
        {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Launching…</>) : `Launch Campaign to ${estimatedDealers} dealers`}
      </Button>
    </div>
  );
}
