"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft, Upload, FileText, Loader2, CheckCircle2, AlertCircle,
  Sparkles, GraduationCap, ChevronRight, Languages,
} from "lucide-react";

type Doc = {
  id: string;
  title: string;
  file_type: string;
  status: "processing" | "ready" | "error";
  page_count: number | null;
};
type ModuleLite = {
  id: string;
  title: string;
  status: string;
  total_topics: number;
  total_questions: number;
};
type Product = {
  id: string;
  company_id: string;
  name: string;
  category: string;
  subcategory: string | null;
  description: string | null;
  mrp_range: string | null;
  key_features: string[] | null;
  competitor_comparison: Record<string, string> | null;
  target_customer: string | null;
  status: string;
  launch_date: string | null;
};

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = params?.id ?? "";
  const router = useRouter();

  const [product, setProduct] = useState<Product | null>(null);
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [modules, setModules] = useState<ModuleLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [language, setLanguage] = useState("hi");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!productId) return;
    try {
      const res = await fetch(`/api/products/${productId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load product");
      setProduct(data.product);
      setDocuments(data.documents ?? []);
      setModules(data.modules ?? []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load product");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load]);

  // Poll while any document is still processing.
  useEffect(() => {
    if (!documents.some((d) => d.status === "processing")) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [documents, load]);

  const uploadFile = useCallback(
    async (file: File) => {
      if (!product) return;
      setUploading(true);
      setActionError(null);
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("productId", product.id);
        formData.append("companyId", product.company_id);
        const res = await fetch("/api/documents/upload", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed");
        await load();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [product, load]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const files = Array.from(e.dataTransfer.files);
      if (files[0]) uploadFile(files[0]);
    },
    [uploadFile]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) uploadFile(file);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [uploadFile]
  );

  const readyDocs = documents.filter((d) => d.status === "ready");

  const handleGenerateTraining = async () => {
    if (!product) return;
    setGenerating(true);
    setActionError(null);
    try {
      const res = await fetch("/api/training/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          documentIds: readyDocs.map((d) => d.id),
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      router.push(`/training/${data.module.id}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Generation failed");
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading product…
      </div>
    );
  }
  if (loadError || !product) {
    return (
      <div className="space-y-4">
        <Link href="/products"><Button variant="ghost" size="sm"><ArrowLeft className="mr-2 h-4 w-4" />Back to products</Button></Link>
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {loadError || "Product not found"}
        </div>
      </div>
    );
  }

  const competitor = product.competitor_comparison || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/products">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">{product.name}</h1>
              <Badge variant="success">{product.status}</Badge>
            </div>
            <p className="text-muted-foreground">
              {product.category}{product.subcategory ? ` · ${product.subcategory}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger className="w-[140px]">
              <Languages className="mr-1.5 h-4 w-4 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hi">Hindi / Hinglish</SelectItem>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={handleGenerateTraining} disabled={generating}>
            {generating ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating…</>
            ) : (
              <><Sparkles className="mr-2 h-4 w-4" /> Generate Training Module</>
            )}
          </Button>
        </div>
      </div>

      {actionError && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" /> {actionError}
        </div>
      )}

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="modules">Training Modules</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Product Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{product.description || "No description."}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">MRP Range</p>
                  <p className="text-sm font-medium">{product.mrp_range || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Target Customer</p>
                  <p className="text-sm font-medium">{product.target_customer || "—"}</p>
                </div>
              </div>
              {product.key_features && product.key_features.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Key Features</p>
                  <div className="flex flex-wrap gap-2">
                    {product.key_features.map((f) => (
                      <Badge key={f} variant="secondary">{f}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {Object.keys(competitor).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Competitor Comparison</CardTitle>
                <CardDescription>Key differentiators for dealer training</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Object.entries(competitor).map(([name, note]) => (
                    <div key={name} className="flex items-start gap-3 rounded-lg border p-3">
                      <Badge variant="outline" className="shrink-0 mt-0.5">{name}</Badge>
                      <p className="text-sm text-muted-foreground">{note}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="documents" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Upload Training Documents</CardTitle>
              <CardDescription>Upload PDF, DOCX, or TXT files for AI training generation</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors ${
                  dragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25"
                }`}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
                    <p className="text-sm font-medium">Uploading document…</p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-sm font-medium">Drag & drop files here</p>
                    <p className="text-xs text-muted-foreground mt-1">PDF, DOCX, TXT (max 10MB)</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.txt,.pptx"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <Button variant="outline" size="sm" className="mt-4" onClick={() => fileInputRef.current?.click()}>
                      Browse Files
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Uploaded Documents</CardTitle>
              <CardDescription>{readyDocs.length} ready · used as the AI training source</CardDescription>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No documents yet. Upload a product brochure or guide to generate training.
                </p>
              ) : (
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{doc.title}</p>
                          {doc.page_count && <p className="text-xs text-muted-foreground">~{doc.page_count} pages</p>}
                        </div>
                      </div>
                      {doc.status === "ready" ? (
                        <div className="flex items-center gap-1 text-green-600 text-xs"><CheckCircle2 className="h-4 w-4" /> Ready</div>
                      ) : doc.status === "processing" ? (
                        <div className="flex items-center gap-1 text-blue-600 text-xs"><Loader2 className="h-4 w-4 animate-spin" /> Processing</div>
                      ) : (
                        <div className="flex items-center gap-1 text-red-600 text-xs"><AlertCircle className="h-4 w-4" /> Error</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Training Modules</CardTitle>
              <CardDescription>AI-generated training built from this product&apos;s documents</CardDescription>
            </CardHeader>
            <CardContent>
              {modules.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <div className="rounded-full bg-muted p-3"><GraduationCap className="h-6 w-6 text-muted-foreground" /></div>
                  <div>
                    <p className="font-medium">No training module yet</p>
                    <p className="text-sm text-muted-foreground">
                      Click “Generate Training Module” above to build one from your documents.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {modules.map((m) => (
                    <Link key={m.id} href={`/training/${m.id}`}>
                      <div className="flex items-center justify-between rounded-lg border p-3 transition hover:bg-muted/50">
                        <div className="flex items-center gap-3">
                          <GraduationCap className="h-5 w-5 text-primary" />
                          <div>
                            <p className="text-sm font-medium">{m.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {m.total_topics} topics · {m.total_questions} questions · {m.status}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
