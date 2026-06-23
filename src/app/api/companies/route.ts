// GET /api/companies — list companies for the selector (with live counts).
// POST /api/companies — create a new company.
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

const INDUSTRIES = ["paints", "electronics", "building_materials", "other"];

export async function POST(req: NextRequest) {
  try {
    const { name, industry, primary_color } = await req.json();
    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Company name is required" }, { status: 400 });
    }
    const supabase = await createServiceRoleClient();

    // Derive a unique slug from the name.
    const base =
      String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "company";
    let slug = base;
    for (let n = 2; ; n++) {
      const { data: clash } = await supabase.from("companies").select("id").eq("slug", slug).maybeSingle();
      if (!clash) break;
      slug = `${base}-${n}`;
    }

    const { data: company, error } = await supabase
      .from("companies")
      .insert({
        name: String(name).trim(),
        slug,
        industry: INDUSTRIES.includes(industry) ? industry : "other",
        primary_color: primary_color || "#6e2b27",
        total_dealers: 0,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    return NextResponse.json({ company });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create company";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const supabase = await createServiceRoleClient();
    const { data: companies, error } = await supabase
      .from("companies")
      .select("*")
      .order("name");
    if (error) throw new Error(error.message);

    // Attach per-company counts (products deduped by name, dealers, modules, campaigns).
    const withCounts = await Promise.all(
      (companies ?? []).map(async (c) => {
        const [{ data: prods }, dealers, modules, campaigns] = await Promise.all([
          supabase.from("products").select("name").eq("company_id", c.id),
          supabase.from("dealers").select("*", { count: "exact", head: true }).eq("company_id", c.id),
          supabase.from("training_modules").select("*", { count: "exact", head: true }).eq("company_id", c.id),
          supabase.from("training_campaigns").select("*", { count: "exact", head: true }).eq("company_id", c.id),
        ]);
        return {
          ...c,
          product_count: new Set((prods ?? []).map((p) => p.name)).size,
          dealer_count: dealers.count ?? 0,
          module_count: modules.count ?? 0,
          campaign_count: campaigns.count ?? 0,
        };
      })
    );

    return NextResponse.json({ companies: withCounts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load companies";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
