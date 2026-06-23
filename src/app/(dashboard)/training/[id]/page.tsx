"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger,
} from "@/components/ui/dialog";
import { WhatsAppSimulator } from "@/components/training/whatsapp-simulator";
import {
  ArrowLeft, Megaphone, Play, Save, ChevronDown, ChevronRight,
  MessageSquare, CheckCircle2, HelpCircle, ListChecks, Sparkles,
  Loader2, RefreshCw, AlertCircle, Smartphone,
} from "lucide-react";

type McqQuestion = {
  prompt: string;
  options: string[];
  correct_index: number;
  topic?: string;
};
type McqTest = {
  id: string;
  questions: McqQuestion[];
  total_questions: number;
  pass_mark: number;
  language?: string;
};
const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

type OutlineQuestion = { question: string; expected_answer_points: string[]; difficulty: string };
type OutlineTopic = { id: number; title: string; teaching_script: string; key_points: string[]; questions: OutlineQuestion[] };
type Outline = { introduction: string; topics: OutlineTopic[]; closing: string };

const emptyOutline: Outline = { introduction: "", topics: [], closing: "" };

export default function ModuleDetailPage() {
  const params = useParams<{ id: string }>();
  const moduleId = params?.id ?? "";
  const [expandedTopics, setExpandedTopics] = useState<Set<number>>(new Set([0]));

  // Real module data only — no demo fallback (empty until the real outline loads).
  const [outline, setOutline] = useState<Outline>(emptyOutline);
  const [moduleTitle, setModuleTitle] = useState("Training Module");
  const [productName, setProductName] = useState("this product");
  const [moduleStatus, setModuleStatus] = useState("active");
  const [moduleLoaded, setModuleLoaded] = useState(false);

  useEffect(() => {
    if (!moduleId) return;
    (async () => {
      try {
        const res = await fetch(`/api/training/${moduleId}`);
        const data = await res.json();
        if (res.ok && data.module) {
          if (data.module.training_outline?.topics) {
            setOutline(data.module.training_outline as Outline);
          }
          setModuleTitle(data.module.title);
          setProductName(data.module.products?.name || data.module.title);
          setModuleStatus(data.module.status);
        }
      } catch {
        // leave the outline empty; the empty-state renders instead of demo data
      } finally {
        setModuleLoaded(true);
      }
    })();
  }, [moduleId]);

  // MCQ test state
  const [mcqTest, setMcqTest] = useState<McqTest | null>(null);
  const [mcqLoading, setMcqLoading] = useState(true);
  const [mcqGenerating, setMcqGenerating] = useState(false);
  const [mcqError, setMcqError] = useState<string | null>(null);

  const loadMcq = useCallback(async () => {
    if (!moduleId) return;
    setMcqLoading(true);
    setMcqError(null);
    try {
      const res = await fetch(`/api/training/generate-mcq?moduleId=${encodeURIComponent(moduleId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load MCQ test");
      setMcqTest(data.test);
    } catch (err) {
      setMcqError(err instanceof Error ? err.message : "Failed to load MCQ test");
    } finally {
      setMcqLoading(false);
    }
  }, [moduleId]);

  useEffect(() => {
    loadMcq();
  }, [loadMcq]);

  const generateMcq = async () => {
    if (!moduleId) return;
    setMcqGenerating(true);
    setMcqError(null);
    try {
      const res = await fetch("/api/training/generate-mcq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "MCQ generation failed");
      setMcqTest(data.test);
    } catch (err) {
      setMcqError(err instanceof Error ? err.message : "MCQ generation failed");
    } finally {
      setMcqGenerating(false);
    }
  };

  const toggleTopic = (index: number) => {
    const next = new Set(expandedTopics);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setExpandedTopics(next);
  };

  const totalQuestions = outline.topics.reduce((sum, t) => sum + t.questions.length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/training">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">{moduleTitle}</h1>
              <Badge variant={moduleStatus === "active" ? "success" : "secondary"}>{moduleStatus}</Badge>
            </div>
            <p className="text-muted-foreground">
              {outline.topics.length} topics &middot; {totalQuestions} questions
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/training/${moduleId}/campaign`}>
            <Button>
              <Megaphone className="mr-2 h-4 w-4" />
              Launch Campaign
            </Button>
          </Link>
        </div>
      </div>

      <Tabs defaultValue="outline">
        <TabsList>
          <TabsTrigger value="outline">Training Outline</TabsTrigger>
          <TabsTrigger value="mcq">MCQ Test</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="outline" className="space-y-4">
          {moduleLoaded && outline.topics.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="rounded-full bg-muted p-3">
                  <Sparkles className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="font-medium">No training content yet</p>
                  <p className="mx-auto max-w-md text-sm text-muted-foreground">
                    This module doesn&apos;t have a generated outline. Upload material on the product page and generate training to populate it.
                  </p>
                </div>
                <Link href="/products">
                  <Button variant="outline"><ArrowLeft className="mr-2 h-4 w-4" /> Go to products</Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
          <>
          {/* Introduction */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Play className="h-4 w-4 text-primary" />
                Introduction
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                key={`intro-${moduleLoaded}`}
                defaultValue={outline.introduction}
                rows={3}
                className="text-sm"
              />
            </CardContent>
          </Card>

          {/* Topics */}
          {outline.topics.map((topic, index) => (
            <Card key={`${moduleLoaded}-${topic.id}-${index}`}>
              <CardHeader
                className="pb-3 cursor-pointer"
                onClick={() => toggleTopic(index)}
              >
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    {expandedTopics.has(index) ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    Topic {topic.id}: {topic.title}
                  </CardTitle>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {topic.questions.length} questions
                    </span>
                  </div>
                </div>
              </CardHeader>
              {expandedTopics.has(index) && (
                <CardContent className="space-y-4">
                  {/* Teaching Script */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                      Teaching Script (what AI speaks)
                    </label>
                    <Textarea defaultValue={topic.teaching_script} rows={2} className="text-sm" />
                  </div>

                  {/* Key Points */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Key Points</label>
                    <div className="flex flex-wrap gap-1.5">
                      {topic.key_points.map((point) => (
                        <Badge key={point} variant="secondary" className="text-xs">{point}</Badge>
                      ))}
                    </div>
                  </div>

                  {/* Questions */}
                  <div className="space-y-3">
                    <label className="text-xs font-medium text-muted-foreground block">Questions</label>
                    {topic.questions.map((q, qi) => (
                      <div key={qi} className="rounded-lg border p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <HelpCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                            <Input defaultValue={q.question} className="text-sm" />
                          </div>
                          <Badge variant={
                            q.difficulty === "easy" ? "success" :
                            q.difficulty === "medium" ? "warning" : "destructive"
                          } className="shrink-0 text-xs">
                            {q.difficulty}
                          </Badge>
                        </div>
                        <div className="ml-6">
                          <label className="text-xs text-muted-foreground">Expected answer points:</label>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {q.expected_answer_points.map((p) => (
                              <Badge key={p} variant="outline" className="text-xs">
                                <CheckCircle2 className="h-3 w-3 mr-1" />{p}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          ))}

          {/* Closing */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                Closing Message
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea key={`closing-${moduleLoaded}`} defaultValue={outline.closing} rows={2} className="text-sm" />
            </CardContent>
          </Card>

          <Button className="w-full">
            <Save className="mr-2 h-4 w-4" />
            Save Changes
          </Button>
          </>
          )}
        </TabsContent>

        <TabsContent value="mcq" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ListChecks className="h-4 w-4 text-primary" />
                    WhatsApp MCQ Test
                  </CardTitle>
                  <CardDescription>
                    {mcqTest
                      ? `${mcqTest.total_questions} questions · ${mcqTest.pass_mark}% to pass · sent over WhatsApp after the voice call`
                      : "Generate a 5-question quiz from this module. Dealers answer it on WhatsApp; passing earns a certificate."}
                  </CardDescription>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline">
                        <Smartphone className="mr-2 h-4 w-4" />
                        Simulate on WhatsApp
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg">
                      <DialogHeader>
                        <DialogTitle>WhatsApp Test Simulation</DialogTitle>
                        <DialogDescription>
                          {mcqTest
                            ? "Exactly how this test reaches the dealer on WhatsApp — no Meta account needed."
                            : "Preview with sample questions. Generate the MCQ to simulate the real test."}
                        </DialogDescription>
                      </DialogHeader>
                      <WhatsAppSimulator
                        questions={mcqTest?.questions ?? []}
                        productName={productName}
                        passMark={mcqTest?.pass_mark ?? 60}
                      />
                    </DialogContent>
                  </Dialog>
                  <Button onClick={generateMcq} disabled={mcqGenerating || !moduleId}>
                    {mcqGenerating ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : mcqTest ? (
                      <RefreshCw className="mr-2 h-4 w-4" />
                    ) : (
                      <Sparkles className="mr-2 h-4 w-4" />
                    )}
                    {mcqGenerating ? "Generating…" : mcqTest ? "Regenerate" : "Generate MCQ"}
                  </Button>
                </div>
              </div>
            </CardHeader>
            {mcqError && (
              <CardContent>
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{mcqError}</span>
                </div>
              </CardContent>
            )}
          </Card>

          {mcqLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading test…
              </CardContent>
            </Card>
          ) : mcqTest && mcqTest.questions.length > 0 ? (
            mcqTest.questions.map((q, qi) => (
              <Card key={qi}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base flex items-start gap-2">
                      <span className="text-muted-foreground">Q{qi + 1}.</span>
                      <span className="font-medium">{q.prompt}</span>
                    </CardTitle>
                    {q.topic && (
                      <Badge variant="secondary" className="shrink-0 text-xs">{q.topic}</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {q.options.map((opt, oi) => {
                    const correct = oi === q.correct_index;
                    return (
                      <div
                        key={oi}
                        className={`flex items-center gap-2 rounded-lg border p-2.5 text-sm ${
                          correct ? "border-green-500/40 bg-green-500/5" : "border-border"
                        }`}
                      >
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                          correct ? "bg-green-600 text-white" : "bg-muted text-muted-foreground"
                        }`}>
                          {OPTION_LETTERS[oi]}
                        </span>
                        <span>{opt}</span>
                        {correct && (
                          <CheckCircle2 className="ml-auto h-4 w-4 text-green-600" />
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <div className="rounded-full bg-muted p-3">
                  <ListChecks className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <p className="font-medium">No MCQ test yet</p>
                  <p className="text-sm text-muted-foreground">
                    Click “Generate MCQ” to create a quiz from this module&apos;s training content.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="preview">
          <Card>
            <CardHeader>
              <CardTitle>Training Preview</CardTitle>
              <CardDescription>Experience the training as a dealer would</CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/dealer/train/preview">
                <Button>
                  <Play className="mr-2 h-4 w-4" />
                  Start Preview
                </Button>
              </Link>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Module Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Passing Score (%)</label>
                  <Input type="number" defaultValue={60} min={0} max={100} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Estimated Duration (min)</label>
                  <Input type="number" defaultValue={10} min={5} max={30} />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Score Breakdown</label>
                <div className="mt-2 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-green-600">Pass (60%+)</span>
                    <span>Certificate issued</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-red-600">Fail (&lt;60%)</span>
                    <span>Can retry once</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
