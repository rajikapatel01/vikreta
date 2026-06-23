import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { generateCertificateNumber } from "@/lib/utils";

// SECURITY (production gate — see PLAN.md §10): this route trusts `sessionId` from the
// request body and uses the service-role client because the app is in intentional demo/
// no-auth mode (NEXT_PUBLIC_DEMO_MODE=true, login bypassed) so there is no manager session
// to authorize against. Before going public, authenticate via the Supabase session client,
// load the caller's manager/dealer identity from auth.uid(), and verify the caller owns the
// session's company/dealer before issuing — never trust company_id/dealer_id from the body.
export async function POST(req: NextRequest) {
  try {
    const { sessionId } = await req.json();
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId required" }, { status: 400 });
    }
    const supabase = await createServiceRoleClient();

    // Get session with related data
    const { data: session } = await supabase
      .from("training_sessions")
      .select(`
        *,
        dealer_assignments(*, dealers(*)),
        training_modules(*, products(*), companies:company_id(*))
      `)
      .eq("id", sessionId)
      .single();

    if (!session || !session.final_score) {
      return NextResponse.json({ error: "Session not found or not completed" }, { status: 404 });
    }

    const module = session.training_modules;
    const dealer = session.dealer_assignments?.dealers;
    const product = module?.products;
    const company = module?.companies;

    const passingScore = module?.passing_score || 60;
    if (session.final_score < passingScore) {
      return NextResponse.json({ error: "Score below passing threshold" }, { status: 400 });
    }

    // Idempotent issuance: if a certificate already exists for this session, return it
    // instead of minting a duplicate.
    const { data: existing } = await supabase
      .from("certificates")
      .select("*")
      .eq("session_id", sessionId)
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ success: true, certificate: existing, existing: true });
    }

    const certNumber = generateCertificateNumber(
      company?.slug || "VK",
      product?.category || "GEN"
    );

    // Create certificate record
    const { data: cert, error } = await supabase
      .from("certificates")
      .insert({
        session_id: sessionId,
        dealer_id: session.dealer_id,
        module_id: session.module_id,
        company_id: session.company_id,
        certificate_number: certNumber,
        dealer_name: dealer?.full_name || "Dealer",
        product_name: product?.name || "Product",
        score: session.final_score,
        valid_until: new Date(Date.now() + 365 * 86400000).toISOString(),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      certificate: cert,
    });
  } catch (error) {
    console.error("Certificate generation error:", error);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}
