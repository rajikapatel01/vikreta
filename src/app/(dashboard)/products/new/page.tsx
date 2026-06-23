"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, X, Plus, AlertCircle } from "lucide-react";
import Link from "next/link";
import { useCompany } from "@/lib/company-context";

const categories = {
  paints: ["Interior Paint", "Exterior Paint", "Waterproofing", "Wood Finish", "Wall Texture", "Primer", "Putty"],
  electronics: ["Switches", "Wires & Cables", "Fans", "Water Heaters", "LED Lights", "MCBs", "Distribution Boards"],
};

export default function NewProductPage() {
  const router = useRouter();
  const { company } = useCompany();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [featureInput, setFeatureInput] = useState("");
  const [form, setForm] = useState({
    name: "",
    category: "",
    subcategory: "",
    description: "",
    mrp_range: "",
    target_customer: "",
    key_features: [] as string[],
    competitor_comparison: {} as Record<string, string>,
  });
  const [competitorName, setCompetitorName] = useState("");
  const [competitorNote, setCompetitorNote] = useState("");

  const addFeature = () => {
    if (featureInput.trim()) {
      setForm({ ...form, key_features: [...form.key_features, featureInput.trim()] });
      setFeatureInput("");
    }
  };

  const removeFeature = (index: number) => {
    setForm({ ...form, key_features: form.key_features.filter((_, i) => i !== index) });
  };

  const addCompetitor = () => {
    if (competitorName.trim() && competitorNote.trim()) {
      setForm({
        ...form,
        competitor_comparison: { ...form.competitor_comparison, [competitorName]: competitorNote },
      });
      setCompetitorName("");
      setCompetitorNote("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) {
      setError("No company selected. Go to Switch Company and pick one first.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, companyId: company.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create product");
      // Land on the new product so the user can upload material & generate training next.
      router.push(`/products/${data.product.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create product");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/products">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Add New Product</h1>
          <p className="text-muted-foreground">Add a product to your catalog for training</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Product details that dealers will learn about</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Product Name</Label>
              <Input
                id="name"
                placeholder="e.g., SmartCare Damp Proof"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {[...categories.paints, ...categories.electronics].map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mrp">MRP Range</Label>
                <Input
                  id="mrp"
                  placeholder="e.g., 350 - 2,500"
                  value={form.mrp_range}
                  onChange={(e) => setForm({ ...form, mrp_range: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="desc">Description</Label>
              <Textarea
                id="desc"
                placeholder="Brief product description..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="target">Target Customer</Label>
              <Input
                id="target"
                placeholder="e.g., Home owners renovating bathrooms"
                value={form.target_customer}
                onChange={(e) => setForm({ ...form, target_customer: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Key Features / USPs</CardTitle>
            <CardDescription>Unique selling points dealers should know</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="Add a key feature..."
                value={featureInput}
                onChange={(e) => setFeatureInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addFeature())}
              />
              <Button type="button" variant="outline" onClick={addFeature}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {form.key_features.map((f, i) => (
                <Badge key={i} variant="secondary" className="gap-1 pr-1">
                  {f}
                  <button type="button" onClick={() => removeFeature(i)} className="ml-1 rounded-full hover:bg-muted p-0.5">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Competitor Comparison</CardTitle>
            <CardDescription>Help dealers handle competitor objections</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="Competitor name"
                value={competitorName}
                onChange={(e) => setCompetitorName(e.target.value)}
                className="w-40"
              />
              <Input
                placeholder="How our product is better..."
                value={competitorNote}
                onChange={(e) => setCompetitorNote(e.target.value)}
                className="flex-1"
              />
              <Button type="button" variant="outline" onClick={addCompetitor}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {Object.entries(form.competitor_comparison).map(([name, note]) => (
              <div key={name} className="flex items-center gap-2 rounded-lg border p-3 text-sm">
                <Badge variant="outline">{name}</Badge>
                <span className="text-muted-foreground">{note}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <div className="flex gap-3">
          <Link href="/products" className="flex-1">
            <Button type="button" variant="outline" className="w-full">Cancel</Button>
          </Link>
          <Button type="submit" className="flex-1" disabled={loading || !company}>
            {loading ? "Saving..." : company ? `Add to ${company.name}` : "Add Product"}
          </Button>
        </div>
      </form>
    </div>
  );
}
