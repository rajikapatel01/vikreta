import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

function chunkText(text: string, chunkSize = 500, overlap = 100): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let start = 0;

  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length);
    chunks.push(words.slice(start, end).join(" "));
    start += chunkSize - overlap;
    if (start >= words.length) break;
  }

  return chunks;
}

function cleanText(text: string): string {
  return text
    .replace(/Page \d+ of \d+/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export async function POST(req: NextRequest) {
  let documentId: string | undefined;
  try {
    ({ documentId } = await req.json());
    const supabase = await createServiceRoleClient();

    // Get document
    const { data: doc, error: docError } = await supabase
      .from("documents")
      .select("*")
      .eq("id", documentId)
      .single();

    if (docError || !doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Download file from Supabase storage
    const { data: fileData, error: fileError } = await supabase.storage
      .from("documents")
      .download(doc.file_url);

    if (fileError || !fileData) {
      await supabase.from("documents").update({ status: "error" }).eq("id", documentId);
      return NextResponse.json({ error: "Failed to download file" }, { status: 500 });
    }

    let rawText = "";

    // Extract text based on file type
    if (doc.file_type === "pdf") {
      // pdf-parse v2 exports a PDFParse class (not a callable function).
      const { PDFParse } = await import("pdf-parse");
      const buffer = Buffer.from(await fileData.arrayBuffer());
      const parser = new PDFParse({ data: buffer });
      try {
        const result = await parser.getText();
        rawText = result.text || "";
      } finally {
        await parser.destroy();
      }
    } else if (doc.file_type === "docx") {
      const mammoth = await import("mammoth");
      const buffer = Buffer.from(await fileData.arrayBuffer());
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value;
    } else if (doc.file_type === "txt") {
      rawText = await fileData.text();
    }

    // Clean text
    rawText = cleanText(rawText);

    // Guard: no extractable text (e.g. a scanned/image-only PDF). Mark error so the
    // UI shows it clearly instead of leaving the document stuck on "processing".
    if (!rawText || rawText.trim().length < 20) {
      await supabase.from("documents").update({ status: "error" }).eq("id", documentId);
      return NextResponse.json(
        { error: "No extractable text found (the file may be scanned/image-only)." },
        { status: 422 }
      );
    }

    // Chunk text (no embeddings — we do simple keyword retrieval at query time)
    const chunks = chunkText(rawText);

    // Store chunks (no embedding column used)
    const chunkRecords = chunks.map((chunk, i) => ({
      document_id: documentId,
      product_id: doc.product_id,
      company_id: doc.company_id,
      chunk_text: chunk,
      chunk_index: i,
      metadata: { source: doc.title, page_estimate: Math.floor(i / 3) + 1 },
    }));

    if (chunkRecords.length > 0) {
      await supabase.from("document_chunks").insert(chunkRecords);
    }

    // Update document status
    await supabase.from("documents").update({
      status: "ready",
      raw_text: rawText,
      page_count: Math.ceil(rawText.length / 3000),
    }).eq("id", documentId);

    return NextResponse.json({
      success: true,
      chunks_created: chunks.length,
      text_length: rawText.length,
    });
  } catch (error) {
    console.error("Document processing error:", error);
    const message = error instanceof Error ? error.message : "Processing failed";
    // Never leave the document stuck on "processing" — mark it errored.
    if (documentId) {
      try {
        const supabase = await createServiceRoleClient();
        await supabase.from("documents").update({ status: "error" }).eq("id", documentId);
      } catch { /* best effort */ }
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
