"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Upload, FileSpreadsheet, CheckCircle2, AlertCircle } from "lucide-react";

export default function ImportDealersPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string[][]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ success: number; errors: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const rows = text.split("\n").slice(0, 6).map((row) => row.split(",").map((c) => c.trim()));
      setPreview(rows);
    };
    reader.readAsText(f);
  };

  const handleImport = () => {
    setImporting(true);
    setTimeout(() => {
      setResult({ success: 48, errors: 2 });
      setImporting(false);
    }, 2000);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dealers">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import Dealers</h1>
          <p className="text-muted-foreground">Bulk import dealers from a CSV file</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>CSV Format</CardTitle>
          <CardDescription>Your CSV should have these columns</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge>name *</Badge>
            <Badge>phone *</Badge>
            <Badge>city *</Badge>
            <Badge>state *</Badge>
            <Badge variant="secondary">shop_name</Badge>
            <Badge variant="secondary">dealer_code</Badge>
            <Badge variant="secondary">region</Badge>
            <Badge variant="secondary">zone</Badge>
            <Badge variant="secondary">dealer_type</Badge>
            <Badge variant="secondary">language</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-2">* = required fields</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Upload CSV
          </CardTitle>
        </CardHeader>
        <CardContent>
          <input
            ref={inputRef}
            type="file"
            accept=".csv"
            onChange={handleFileSelect}
            className="hidden"
          />
          <div
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 cursor-pointer hover:border-primary/50 transition-colors"
          >
            <FileSpreadsheet className="h-8 w-8 text-muted-foreground mb-2" />
            {file ? (
              <>
                <p className="text-sm font-medium">{file.name}</p>
                <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium">Click to select CSV file</p>
                <p className="text-xs text-muted-foreground">or drag and drop</p>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Preview */}
      {preview.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>First 5 rows of your file</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    {preview[0]?.map((h, i) => (
                      <th key={i} className="px-2 py-1 text-left font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(1).map((row, ri) => (
                    <tr key={ri} className="border-b">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-2 py-1">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Result */}
      {result && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-green-600" />
              <div>
                <p className="font-medium text-green-800">{result.success} dealers imported successfully</p>
                {result.errors > 0 && (
                  <p className="text-sm text-yellow-700 flex items-center gap-1 mt-1">
                    <AlertCircle className="h-4 w-4" />
                    {result.errors} rows had errors (duplicate phone numbers)
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {file && !result && (
        <Button onClick={handleImport} disabled={importing} className="w-full">
          {importing ? "Importing..." : "Import Dealers"}
        </Button>
      )}
    </div>
  );
}
