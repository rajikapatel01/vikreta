export interface Company {
  id: string;
  name: string;
  slug: string;
  industry: "paints" | "electronics" | "building_materials" | "other";
  logo_url: string | null;
  primary_color: string;
  total_dealers: number;
  created_at: string;
  updated_at: string;
}

export interface Manager {
  id: string;
  company_id: string;
  full_name: string;
  email: string;
  role: "admin" | "manager" | "viewer";
  designation: string | null;
  region: string | null;
  created_at: string;
  company?: Company;
}

export interface Dealer {
  id: string;
  company_id: string;
  full_name: string;
  phone: string;
  shop_name: string | null;
  city: string;
  state: string;
  region: string | null;
  zone: string | null;
  dealer_code: string | null;
  dealer_type: "retail" | "wholesale" | "distributor" | "sub_dealer";
  preferred_language: "hi" | "en" | "hinglish" | "ta" | "te" | "bn" | "mr";
  is_active: boolean;
  joined_at: string;
  last_trained_at: string | null;
  total_trainings_completed: number;
  average_score: number;
  created_at: string;
}

export interface Product {
  id: string;
  company_id: string;
  name: string;
  category: string;
  subcategory: string | null;
  description: string | null;
  launch_date: string | null;
  mrp_range: string | null;
  key_features: string[];
  competitor_comparison: Record<string, string> | null;
  target_customer: string | null;
  product_image_url: string | null;
  status: "upcoming" | "active" | "discontinued";
  created_at: string;
}

export interface Document {
  id: string;
  company_id: string;
  product_id: string | null;
  title: string;
  file_url: string;
  file_type: "pdf" | "docx" | "txt" | "pptx";
  raw_text: string | null;
  page_count: number | null;
  status: "processing" | "ready" | "error";
  uploaded_by: string | null;
  created_at: string;
}

export interface DocumentChunk {
  id: string;
  document_id: string;
  product_id: string | null;
  company_id: string;
  chunk_text: string;
  chunk_index: number;
  embedding: number[] | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TrainingModule {
  id: string;
  company_id: string;
  product_id: string | null;
  title: string;
  description: string | null;
  language: string;
  training_outline: TrainingOutline;
  total_topics: number;
  total_questions: number;
  passing_score: number;
  estimated_duration_mins: number;
  status: "draft" | "active" | "archived";
  created_by: string | null;
  created_at: string;
  updated_at: string;
  product?: Product;
}

export interface TrainingOutline {
  introduction: string;
  topics: TrainingTopic[];
  closing: string;
}

export interface TrainingTopic {
  id: number;
  title: string;
  teaching_script: string;
  key_points: string[];
  questions: TrainingQuestion[];
}

export interface TrainingQuestion {
  question: string;
  expected_answer_points: string[];
  difficulty: "easy" | "medium" | "hard";
}

export interface TrainingCampaign {
  id: string;
  company_id: string;
  module_id: string;
  title: string;
  target_regions: string[] | null;
  target_states: string[] | null;
  target_dealer_types: string[] | null;
  total_dealers_targeted: number;
  total_completed: number;
  total_passed: number;
  average_score: number;
  start_date: string;
  deadline: string;
  reminder_frequency: "daily" | "alternate_days" | "weekly" | "none";
  status: "scheduled" | "active" | "completed" | "cancelled";
  created_by: string | null;
  created_at: string;
  module?: TrainingModule;
}

export interface DealerAssignment {
  id: string;
  campaign_id: string;
  module_id: string;
  dealer_id: string;
  company_id: string;
  status: "pending" | "invited" | "seen" | "in_progress" | "completed" | "passed" | "failed" | "expired";
  invited_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  score: number | null;
  attempts: number;
  reminders_sent: number;
  created_at: string;
  dealer?: Dealer;
  module?: TrainingModule;
  campaign?: TrainingCampaign;
}

export interface TrainingSession {
  id: string;
  assignment_id: string;
  dealer_id: string;
  module_id: string;
  company_id: string;
  current_topic_index: number;
  current_phase: "introduction" | "teaching" | "questioning" | "quiz" | "completed";
  messages: ChatMessage[];
  topic_scores: Record<string, TopicScore>;
  questions_asked: number;
  correct_answers: number;
  final_score: number | null;
  language_used: string;
  duration_seconds: number | null;
  started_at: string;
  completed_at: string | null;
  weak_topics: string[] | null;
  strong_topics: string[] | null;
  ai_feedback: string | null;
}

export interface ChatMessage {
  role: "ai" | "dealer";
  content: string;
  audio_url?: string;
  transcript?: string;
  timestamp: string;
}

export interface TopicScore {
  asked: number;
  correct: number;
  score: number;
}

export interface Certificate {
  id: string;
  session_id: string;
  dealer_id: string;
  module_id: string;
  company_id: string;
  certificate_number: string;
  dealer_name: string;
  product_name: string;
  score: number;
  issued_at: string;
  valid_until: string | null;
  pdf_url: string | null;
  created_at: string;
}

// AI response types
export interface TrainingChatResponse {
  message: string;
  evaluation: {
    was_question_asked: boolean;
    dealer_answer_correct: boolean | "partial" | null;
    score_for_answer: number | null;
    topic: string;
    feedback_note: string;
  };
  next_state: {
    phase: "teaching" | "questioning" | "quiz" | "completed";
    topic_index: number;
    questions_asked: number;
    correct_answers: number;
    is_complete: boolean;
  };
}
