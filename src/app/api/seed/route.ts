import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

const companies = [
  { name: "Asian Paints", slug: "asian-paints", industry: "paints", primary_color: "#FF6B35" },
  { name: "Havells India", slug: "havells-india", industry: "electronics", primary_color: "#003DA5" },
];

const asianPaintsProducts = [
  {
    name: "SmartCare Damp Proof",
    category: "Waterproofing",
    subcategory: "Exterior Wall",
    description: "Advanced waterproofing solution that prevents dampness and seepage in exterior walls",
    mrp_range: "350 - 2,500",
    key_features: ["5L covers 50 sq ft", "10 year warranty", "Easy DIY application", "Weather resistant", "Anti-fungal"],
    competitor_comparison: { "Dr. Fixit": "More expensive but less coverage per litre", "Berger WeatherCoat": "Similar price but no anti-fungal property" },
    target_customer: "Home owners renovating bathrooms and exterior walls",
    status: "active",
  },
  {
    name: "Royale Luxury Emulsion",
    category: "Interior Premium",
    subcategory: "Interior Wall",
    description: "Ultra-premium interior paint with silk-like finish and superior coverage",
    mrp_range: "500 - 4,800",
    key_features: ["Silk finish", "Stain guard technology", "Low VOC", "2000+ shades", "Washable"],
    competitor_comparison: { "Nerolac Impressions": "Less sheen compared to Royale", "Berger Silk": "Similar but fewer shade options" },
    target_customer: "Premium home buyers and interior decorators",
    status: "active",
  },
  {
    name: "Apex Ultima Weather Proof",
    category: "Exterior Paint",
    subcategory: "Exterior Wall",
    description: "All-weather exterior paint with 7-year protection guarantee",
    mrp_range: "280 - 3,200",
    key_features: ["7 year guarantee", "All-weather protection", "Anti-algal", "Dust proof", "UV resistant"],
    competitor_comparison: { "Nerolac Excel": "Shorter guarantee period", "Dulux Weathershield": "Higher price for similar protection" },
    target_customer: "Home owners and painters for exterior renovation",
    status: "active",
  },
];

const havellsProducts = [
  {
    name: "Havells REO Modular Switches",
    category: "Switches",
    subcategory: "Modular Switches",
    description: "New range of modular switches with sleek design and high durability",
    mrp_range: "45 - 850",
    key_features: ["10A/16A ratings", "Fire retardant", "Silver alloy contacts", "25000 operations life", "ISI certified"],
    competitor_comparison: { "Legrand": "Premium price, similar features", "Anchor Roma": "Lower durability" },
    target_customer: "Electricians and home builders",
    status: "active",
  },
  {
    name: "Havells Stealth Air BLDC Fan",
    category: "Fans",
    subcategory: "Ceiling Fan",
    description: "Energy efficient BLDC ceiling fan saving up to 50% electricity",
    mrp_range: "2,800 - 5,500",
    key_features: ["BLDC motor", "50% energy saving", "Remote control", "Timer function", "Silent operation"],
    competitor_comparison: { "Crompton Energion": "Similar efficiency but no timer", "Orient Aeroquiet": "Noisier at high speed" },
    target_customer: "Energy-conscious home owners",
    status: "active",
  },
  {
    name: "Havells Instanio Prime Water Heater",
    category: "Water Heaters",
    subcategory: "Instant",
    description: "Instant water heater with advanced safety features",
    mrp_range: "3,200 - 6,800",
    key_features: ["3L/6L capacity", "ISI marked", "Heavy duty element", "5 safety systems", "2 year warranty"],
    competitor_comparison: { "Bajaj Flora": "Fewer safety features", "AO Smith": "More expensive for same capacity" },
    target_customer: "Households needing hot water solutions",
    status: "active",
  },
];

const indianNames = [
  "Ramesh Sharma", "Sunil Yadav", "Ajay Patel", "Manoj Gupta", "Prakash Joshi",
  "Rajesh Kumar", "Venkatesh Rao", "Murugan S", "Amit Singh", "Santosh Nair",
  "Vikram Thakur", "Deepak Verma", "Sanjay Mishra", "Pradeep Chauhan", "Ashok Reddy",
  "Ravi Shankar", "Gopal Krishna", "Dinesh Tiwari", "Arun Mehta", "Kiran Patil",
  "Suresh Pandey", "Mahesh Dubey", "Naveen Jain", "Rohit Agarwal", "Vivek Saxena",
  "Rakesh Soni", "Pankaj Bhatt", "Gaurav Rana", "Nitin Desai", "Yogesh Kulkarni",
  "Harish Menon", "Ramakrishna B", "Anand Pillai", "Sathish Kumar", "Rajkumar V",
  "Mohan Das", "Kamal Nath", "Bharat Singh", "Girish Bhat", "Ashwin Iyer",
  "Suraj Pal", "Hemant Jha", "Deva Rajan", "Farhan Sheikh", "Imran Khan",
  "Javed Ali", "Irfan Pathan", "Arif Hussain", "Zaheer Abbas", "Nadeem Qureshi",
];

const shopSuffixes = ["Paint House", "Hardware Store", "Paint Centre", "Building Materials", "Electricals", "Paint & Hardware", "Home Solutions", "Trading Co", "Enterprises", "Depot"];

const dealers = [
  // UP - 10
  ...Array.from({ length: 10 }, (_, i) => ({
    full_name: indianNames[i],
    phone: `+9198765${String(43210 + i).padStart(5, "0")}`,
    shop_name: `${indianNames[i].split(" ")[0]} ${shopSuffixes[i % shopSuffixes.length]}`,
    city: ["Lucknow", "Varanasi", "Agra", "Kanpur", "Meerut", "Allahabad", "Noida", "Ghaziabad", "Bareilly", "Gorakhpur"][i],
    state: "Uttar Pradesh",
    region: "North",
    zone: "UP-" + (i < 5 ? "Central" : "East"),
    dealer_type: i % 3 === 0 ? "wholesale" : "retail",
    preferred_language: "hi",
  })),
  // Rajasthan - 10
  ...Array.from({ length: 10 }, (_, i) => ({
    full_name: indianNames[10 + i],
    phone: `+9198765${String(43220 + i).padStart(5, "0")}`,
    shop_name: `${indianNames[10 + i].split(" ")[0]} ${shopSuffixes[(10 + i) % shopSuffixes.length]}`,
    city: ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Bhilwara", "Alwar", "Sikar", "Pali"][i],
    state: "Rajasthan",
    region: "North",
    zone: "Rajasthan-" + (i < 5 ? "East" : "West"),
    dealer_type: "retail",
    preferred_language: "hi",
  })),
  // Maharashtra - 10
  ...Array.from({ length: 10 }, (_, i) => ({
    full_name: indianNames[20 + i],
    phone: `+9198765${String(43230 + i).padStart(5, "0")}`,
    shop_name: `${indianNames[20 + i].split(" ")[0]} ${shopSuffixes[(20 + i) % shopSuffixes.length]}`,
    city: ["Mumbai", "Pune", "Nagpur", "Nashik", "Aurangabad", "Thane", "Kolhapur", "Solapur", "Nanded", "Satara"][i],
    state: "Maharashtra",
    region: "West",
    zone: "Maharashtra-" + (i < 5 ? "West" : "East"),
    dealer_type: i % 4 === 0 ? "distributor" : "retail",
    preferred_language: "hinglish",
  })),
  // Tamil Nadu - 10
  ...Array.from({ length: 10 }, (_, i) => ({
    full_name: indianNames[30 + i],
    phone: `+9198765${String(43240 + i).padStart(5, "0")}`,
    shop_name: `${indianNames[30 + i].split(" ")[0]} ${shopSuffixes[(30 + i) % shopSuffixes.length]}`,
    city: ["Chennai", "Coimbatore", "Madurai", "Salem", "Trichy", "Tirunelveli", "Vellore", "Erode", "Thoothukudi", "Dindigul"][i],
    state: "Tamil Nadu",
    region: "South",
    zone: "TN-" + (i < 5 ? "North" : "South"),
    dealer_type: "retail",
    preferred_language: "en",
  })),
  // Karnataka - 10
  ...Array.from({ length: 10 }, (_, i) => ({
    full_name: indianNames[40 + i],
    phone: `+9198765${String(43250 + i).padStart(5, "0")}`,
    shop_name: `${indianNames[40 + i].split(" ")[0]} ${shopSuffixes[(40 + i) % shopSuffixes.length]}`,
    city: ["Bangalore", "Mysore", "Hubli", "Mangalore", "Belgaum", "Davangere", "Shimoga", "Gulbarga", "Bellary", "Udupi"][i],
    state: "Karnataka",
    region: "South",
    zone: "KA-" + (i < 5 ? "South" : "North"),
    dealer_type: "retail",
    preferred_language: "en",
  })),
];

const sampleTrainingOutline = {
  introduction: "Namaste! Aaj hum Asian Paints ka naya product sikhenge - SmartCare Damp Proof. Yeh ek waterproofing solution hai jo aapke customers ke liye bahut kaam ka hai.",
  topics: [
    {
      id: 1,
      title: "Product Features",
      teaching_script: "SmartCare Damp Proof ek advanced waterproofing solution hai. 5 litre se 50 square feet area cover hota hai. 10 saal ki warranty milti hai aur application bhi easy hai.",
      key_points: ["5L covers 50 sq ft", "10 year warranty", "Easy application", "Anti-fungal"],
      questions: [
        { question: "Agar customer pooche ki yeh kitne area mein lagega, toh aap kya bolenge?", expected_answer_points: ["5 litre covers 50 sq ft", "2 coat application", "mention warranty"], difficulty: "easy" },
        { question: "Painter bole ki yeh lagana mushkil hai, toh aap kya samjhaoge?", expected_answer_points: ["Easy DIY application", "Roller ya brush se lag jata hai", "No special tools"], difficulty: "medium" },
      ],
    },
    {
      id: 2,
      title: "Competitor Comparison",
      teaching_script: "Market mein Dr. Fixit aur Berger WeatherCoat bhi hain. SmartCare ka coverage zyada hai aur anti-fungal property hai jo Dr. Fixit mein nahi milta.",
      key_points: ["Better coverage than Dr. Fixit", "Anti-fungal unique feature", "Better value"],
      questions: [
        { question: "Customer bolta hai Dr. Fixit sasta hai, toh aap kya bolenge?", expected_answer_points: ["Better coverage per litre", "Anti-fungal property", "10 year vs 5 year warranty"], difficulty: "hard" },
      ],
    },
    {
      id: 3,
      title: "Pricing & Schemes",
      teaching_script: "SmartCare Damp Proof ka MRP 350 se 2500 rupaye tak hai. Abhi launch offer mein 15% extra milta hai. Dealer margin 18% hai.",
      key_points: ["MRP 350-2500", "15% extra launch offer", "18% dealer margin"],
      questions: [
        { question: "Customer bole mehenga hai, toh value kaise samjhaoge?", expected_answer_points: ["Per sq ft cost calculation", "Long term savings", "No reapplication for 10 years"], difficulty: "medium" },
      ],
    },
    {
      id: 4,
      title: "Customer Objection Handling",
      teaching_script: "Sabse common objection - mehenga hai, Dr. Fixit lagwa lo. Value selling karo. Per sq ft cost compare karo aur long-term savings bataao.",
      key_points: ["Value selling", "Per sq ft comparison", "Long-term savings"],
      questions: [
        { question: "Painter aake bole ki waterproofing mein Dr. Fixit lagao, toh aap customer ko kya bolenge?", expected_answer_points: ["SmartCare better coverage", "Anti-fungal", "Asian Paints brand trust"], difficulty: "hard" },
        { question: "Customer bole local waterproofing karwa lenge, kya bolenge?", expected_answer_points: ["Local lasts 2-3 years", "SmartCare lasts 10 years", "Total cost over time"], difficulty: "hard" },
      ],
    },
  ],
  closing: "Bahut achha! Aapne SmartCare Damp Proof ke baare mein achhe se seekh liya. Ab aap apne customers ko confidently recommend kar sakte hain!",
};

export async function POST() {
  try {
    const supabase = await createServiceRoleClient();

    // Insert companies
    const { data: companyData } = await supabase
      .from("companies")
      .upsert(companies, { onConflict: "slug" })
      .select();

    if (!companyData || companyData.length === 0) {
      return NextResponse.json({ error: "Failed to create companies" }, { status: 500 });
    }

    const asianPaints = companyData.find((c) => c.slug === "asian-paints")!;
    const havells = companyData.find((c) => c.slug === "havells-india")!;

    // Insert products — idempotent: only add products that don't already exist
    // for the company (matched by name), so re-seeding never creates duplicates.
    const apProducts = asianPaintsProducts.map((p) => ({ ...p, company_id: asianPaints.id }));
    const hvProducts = havellsProducts.map((p) => ({ ...p, company_id: havells.id }));

    const { data: existingProducts } = await supabase
      .from("products")
      .select("id, name, company_id")
      .in("company_id", [asianPaints.id, havells.id]);
    const existingKeys = new Set((existingProducts ?? []).map((p) => `${p.company_id}|${p.name}`));
    const productsToInsert = [...apProducts, ...hvProducts].filter(
      (p) => !existingKeys.has(`${p.company_id}|${p.name}`)
    );

    let insertedProducts: { id: string; name: string; company_id: string }[] = [];
    if (productsToInsert.length > 0) {
      const { data } = await supabase.from("products").insert(productsToInsert).select("id, name, company_id");
      insertedProducts = data ?? [];
    }
    const allProducts = [...(existingProducts ?? []), ...insertedProducts];

    // Insert dealers (all for Asian Paints for demo)
    const dealerRecords = dealers.map((d) => ({
      ...d,
      company_id: asianPaints.id,
      is_active: true,
      total_trainings_completed: Math.floor(Math.random() * 6),
      average_score: Math.floor(Math.random() * 40) + 50,
    }));

    await supabase.from("dealers").upsert(dealerRecords, { onConflict: "company_id,phone" });

    // Update company dealer count
    await supabase
      .from("companies")
      .update({ total_dealers: 50 })
      .eq("id", asianPaints.id);

    // Create sample training module for SmartCare — only if one doesn't exist yet.
    const smartcare = allProducts?.find((p) => p.name === "SmartCare Damp Proof");
    const { data: existingModules } = smartcare
      ? await supabase.from("training_modules").select("id").eq("product_id", smartcare.id).limit(1)
      : { data: [] };
    if (smartcare && (!existingModules || existingModules.length === 0)) {
      await supabase.from("training_modules").insert({
        company_id: asianPaints.id,
        product_id: smartcare.id,
        title: "SmartCare Damp Proof - Dealer Training",
        description: "Complete training module for SmartCare Damp Proof waterproofing product",
        language: "hi",
        training_outline: sampleTrainingOutline,
        total_topics: 4,
        total_questions: 6,
        passing_score: 60,
        estimated_duration_mins: 10,
        status: "active",
      });
    }

    return NextResponse.json({
      success: true,
      companies: companyData.length,
      products: allProducts?.length || 0,
      dealers: dealerRecords.length,
    });
  } catch (error) {
    console.error("Seed error:", error);
    return NextResponse.json({ error: "Seed failed" }, { status: 500 });
  }
}
