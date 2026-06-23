import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const productId = formData.get("productId") as string;
    const companyId = formData.get("companyId") as string;
    const uploadedBy = formData.get("uploadedBy") as string | null;

    if (!file || !productId || !companyId) {
      return NextResponse.json(
        { error: "Missing required fields: file, productId, companyId" },
        { status: 400 }
      );
    }

    // Validate file type
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !["pdf", "docx", "txt", "pptx"].includes(ext)) {
      return NextResponse.json(
        { error: "Unsupported file type. Use PDF, DOCX, TXT, or PPTX." },
        { status: 400 }
      );
    }

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size exceeds 10MB limit." },
        { status: 400 }
      );
    }

    const supabase = await createServiceRoleClient();

    // Upload to Supabase Storage
    const filePath = `${companyId}/${productId}/${Date.now()}-${file.name}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("documents")
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    // Create document record
    const { data: doc, error: dbError } = await supabase
      .from("documents")
      .insert({
        company_id: companyId,
        product_id: productId,
        title: file.name,
        file_url: filePath,
        file_type: ext,
        status: "processing",
        uploaded_by: uploadedBy || null,
      })
      .select()
      .single();

    if (dbError) {
      return NextResponse.json(
        { error: `Database error: ${dbError.message}` },
        { status: 500 }
      );
    }

    // Trigger async processing
    fetch(`${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/documents/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId: doc.id }),
    }).catch(() => {
      // Processing runs in background
    });

    return NextResponse.json({
      success: true,
      document: doc,
    });
  } catch (error) {
    console.error("Document upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
