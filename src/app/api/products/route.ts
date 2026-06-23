// GET /api/products — list products (service-role read; demo bypasses RLS).
// POST /api/products — create a product under a company.
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { companyId, name } = body;
    if (!companyId || !name?.trim()) {
      return NextResponse.json({ error: "companyId and name are required" }, { status: 400 });
    }
    const supabase = await createServiceRoleClient();

    // Make sure the company exists (clear error instead of an FK violation).
    const { data: company } = await supabase.from("companies").select("id").eq("id", companyId).maybeSingle();
    if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });

    const { data: product, error } = await supabase
      .from("products")
      .insert({
        company_id: companyId,
        name: name.trim(),
        category: body.category?.trim() || "General",
        subcategory: body.subcategory?.trim() || null,
        description: body.description?.trim() || null,
        mrp_range: body.mrp_range?.trim() || null,
        target_customer: body.target_customer?.trim() || null,
        key_features: Array.isArray(body.key_features) ? body.key_features : [],
        competitor_comparison: body.competitor_comparison && typeof body.competitor_comparison === "object" ? body.competitor_comparison : {},
        status: "active",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    return NextResponse.json({ product });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create product";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const companyId = req.nextUrl.searchParams.get("companyId");
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("products")
      .select("*, companies(name, slug, industry)")
      .order("created_at", { ascending: true });
    if (companyId) query = query.eq("company_id", companyId);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    // De-duplicate by company+name (keeps the earliest), so repeated demo
    // seeds never surface the same product twice in the catalog.
    const seen = new Set<string>();
    const products = (data ?? []).filter((p) => {
      const key = `${p.company_id}|${p.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return NextResponse.json({ products });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load products";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
