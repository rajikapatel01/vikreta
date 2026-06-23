import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { productId, documentIds, language = "hi" } = await req.json();
    const supabase = await createServiceRoleClient();

    // Get product info
    const { data: product } = await supabase
      .from("products")
      .select("*, companies(*)")
      .eq("id", productId)
      .single();

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Get document texts (use raw text directly, no embeddings needed)
    let fullDocText = "";
    if (documentIds && documentIds.length > 0) {
      const { data: docs } = await supabase
        .from("documents")
        .select("raw_text, title")
        .in("id", documentIds)
        .eq("status", "ready");

      if (docs) {
        // Llama 3.3 has 128K context window, so we can include full docs
        fullDocText = docs.map((d) => `--- ${d.title} ---\n${d.raw_text}`).join("\n\n");
        // Truncate if very long (keep 40K chars to stay safe)
        if (fullDocText.length > 40000) {
          fullDocText = fullDocText.slice(0, 40000) + "\n...(truncated)";
        }
      }
    }

    // If no docs, use product info
    if (!fullDocText) {
      fullDocText = `
Product: ${product.name}
Category: ${product.category}
Description: ${product.description || "N/A"}
Key Features: ${(product.key_features || []).join(", ")}
MRP Range: ${product.mrp_range || "N/A"}
Target Customer: ${product.target_customer || "N/A"}
Competitor Info: ${JSON.stringify(product.competitor_comparison || {})}
      `.trim();
    }

    const company = product.companies;
    const langLabel = language === "hi" ? "Hindi/Hinglish" : language === "en" ? "English" : "Hindi/Hinglish";

    const systemPrompt = `You are a training designer for ${company?.name || "the company"}, a ${company?.industry || "consumer goods"} company in India.
Create a voice-based training module for dealers/shopkeepers.

PRODUCT: ${product.name}
CATEGORY: ${product.category}
LANGUAGE: ${langLabel}

PRODUCT DOCUMENTATION:
${fullDocText}

Generate a training outline in JSON format. This training will be conducted as a VOICE CONVERSATION with small-town dealers who speak Hindi/Hinglish.

RULES:
- Keep language SIMPLE. Think shopkeeper in Meerut, not MBA graduate.
- Use Hinglish naturally: "Yeh product ka USP yeh hai ki..."
- Create 4-6 topics maximum
- Each topic: 1-2 teaching points + 1-2 verbal questions
- Questions must be SCENARIO-BASED:
  NOT: "SmartCare mein kya features hain?" (rote memory)
  YES: "Painter aake bole ki waterproofing mein Dr. Fixit lagao, toh aap kya bolenge?" (real selling scenario)
- Include competitor objection handling
- Include pricing/scheme related questions
- Total 8-12 questions across all topics
- Each AI teaching segment should be MAX 3 sentences (this is voice!)

RESPOND WITH ONLY VALID JSON in this exact format (no markdown, no code fences):
{
  "introduction": "Brief greeting and product intro for the AI to speak",
  "topics": [
    {
      "id": 1,
      "title": "Topic Title",
      "teaching_script": "What the AI should teach (max 3 sentences)",
      "key_points": ["point1", "point2"],
      "questions": [
        {
          "question": "Scenario-based question in Hinglish",
          "expected_answer_points": ["expected point 1", "expected point 2"],
          "difficulty": "easy"
        }
      ]
    }
  ],
  "closing": "Congratulations and summary message"
}`;

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: systemPrompt }],
      temperature: 0.7,
      max_tokens: 4096,
      response_format: { type: "json_object" },
    });

    const responseText = completion.choices[0]?.message?.content || "";
    const trainingOutline = JSON.parse(responseText);

    // Validate structure
    if (!trainingOutline.topics || !Array.isArray(trainingOutline.topics)) {
      return NextResponse.json({ error: "Invalid AI response structure" }, { status: 500 });
    }

    // Count questions
    const totalQuestions = trainingOutline.topics.reduce(
      (sum: number, t: { questions: unknown[] }) => sum + (t.questions?.length || 0),
      0
    );

    // Create training module
    const { data: module, error } = await supabase
      .from("training_modules")
      .insert({
        company_id: product.company_id,
        product_id: productId,
        title: `${product.name} - Dealer Training`,
        description: `AI-generated training module for ${product.name}`,
        language,
        training_outline: trainingOutline,
        total_topics: trainingOutline.topics.length,
        total_questions: totalQuestions,
        passing_score: 60,
        estimated_duration_mins: Math.max(8, Math.ceil(totalQuestions * 1.2)),
        status: "draft",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, module });
  } catch (error) {
    console.error("Training generation error:", error);
    const message = error instanceof Error ? error.message : "Generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
