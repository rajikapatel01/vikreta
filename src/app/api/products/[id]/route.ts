// GET /api/products/[id] — product + company + its documents + any training module.
import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createServiceRoleClient();

    const { data: product, error } = await supabase
      .from("products")
      .select("*, companies(*)")
      .eq("id", id)
      .single();
    if (error || !product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const { data: documents } = await supabase
      .from("documents")
      .select("id, title, file_type, status, page_count, created_at")
      .eq("product_id", id)
      .order("created_at", { ascending: true });

    const { data: modules } = await supabase
      .from("training_modules")
      .select("id, title, status, total_topics, total_questions, created_at")
      .eq("product_id", id)
      .order("created_at", { ascending: false });

    return NextResponse.json({
      product,
      company: product.companies,
      documents: documents ?? [],
      modules: modules ?? [],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load product";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
