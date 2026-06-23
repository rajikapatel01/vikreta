"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useVoiceRecorder } from "@/lib/hooks/use-voice-recorder";
import { useTTS } from "@/lib/hooks/use-tts";
import {
  ArrowLeft, Mic, MicOff, Send, Volume2, Keyboard, Award,
  Download, Loader2, CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface Message {
  role: "ai" | "dealer";
  content: string;
  timestamp: string;
  isPlaying?: boolean;
}

// Demo training outline for local demo mode
const demoResponses = [
  {
    message: "Namaste Ramesh ji! Aaj hum Asian Paints ka naya product sikhenge - SmartCare Damp Proof. Yeh ek waterproofing solution hai jo aapke customers ke liye bahut kaam ka hai. Kya aap ready hain?",
    phase: "introduction" as const,
    topicIndex: 0,
    questionsAsked: 0,
    correctAnswers: 0,
    isComplete: false,
  },
  {
    message: "Bahut achha! Toh sabse pehle main aapko product ke features bata deta hoon. SmartCare Damp Proof ka sabse bada fayda yeh hai ki 5 litre se 50 square feet area cover hota hai. Aur 10 saal ki warranty milti hai. Easy application hai - roller ya brush se lag jaata hai.",
    phase: "teaching" as const,
    topicIndex: 0,
    questionsAsked: 0,
    correctAnswers: 0,
    isComplete: false,
  },
  {
    message: "Ab ek sawaal - Agar customer pooche ki yeh kitne area mein lagega, toh aap kya bolenge?",
    phase: "questioning" as const,
    topicIndex: 0,
    questionsAsked: 1,
    correctAnswers: 0,
    isComplete: false,
  },
  {
    message: "Bilkul sahi Ramesh ji! 5 litre se 50 square feet cover hota hai, 2 coat lagana hota hai. Ab agle topic pe chalte hain - Competitor Comparison. Market mein Dr. Fixit aur Berger WeatherCoat bhi hain. Lekin SmartCare ka coverage zyada hai aur anti-fungal bhi hai.",
    phase: "teaching" as const,
    topicIndex: 1,
    questionsAsked: 1,
    correctAnswers: 1,
    isComplete: false,
  },
  {
    message: "Customer bolta hai ki Dr. Fixit sasta hai, toh aap kya bolenge?",
    phase: "questioning" as const,
    topicIndex: 1,
    questionsAsked: 2,
    correctAnswers: 1,
    isComplete: false,
  },
  {
    message: "Bahut achha! Aapne sahi kaha - SmartCare ka per sq ft cost kam hai aur 10 saal warranty hai. Ab pricing ki baat karte hain. MRP 350 se 2500 hai pack size ke hisaab se. Abhi launch offer mein 15% extra milta hai.",
    phase: "teaching" as const,
    topicIndex: 2,
    questionsAsked: 2,
    correctAnswers: 2,
    isComplete: false,
  },
  {
    message: "Customer bole mehenga hai, toh aap value kaise samjhaoge?",
    phase: "questioning" as const,
    topicIndex: 2,
    questionsAsked: 3,
    correctAnswers: 2,
    isComplete: false,
  },
  {
    message: "Sahi jawab! Ab last topic - Customer Objections. Agar painter aake bole ki waterproofing mein Dr. Fixit lagao, toh aap customer ko kya bolenge?",
    phase: "questioning" as const,
    topicIndex: 3,
    questionsAsked: 4,
    correctAnswers: 3,
    isComplete: false,
  },
  {
    message: "Excellent Ramesh ji! Aapne bahut achhe se sab samjha. Aapka final score hai 85%. Certificate generate ho raha hai. SmartCare Damp Proof ab aap confidently bech sakte hain!",
    phase: "completed" as const,
    topicIndex: 3,
    questionsAsked: 4,
    correctAnswers: 4,
    isComplete: true,
    finalScore: 85,
  },
];

export default function TrainingSessionPage() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [textInput, setTextInput] = useState("");
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<string>("introduction");
  const [topicIndex, setTopicIndex] = useState(0);
  const [questionsAsked, setQuestionsAsked] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { isRecording, startRecording, stopRecording, audioLevel } = useVoiceRecorder();
  const { speak, stop: stopSpeaking } = useTTS();

  const totalTopics = 4;
  const totalQuestions = 4;

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Start the training
  useEffect(() => {
    if (messages.length === 0) {
      handleAIResponse();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAIResponse = async () => {
    if (demoStep >= demoResponses.length) return;

    setLoading(true);
    const response = demoResponses[demoStep];

    // Simulate API delay
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 500));

    const aiMessage: Message = {
      role: "ai",
      content: response.message,
      timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, aiMessage]);
    setCurrentPhase(response.phase);
    setTopicIndex(response.topicIndex);
    setQuestionsAsked(response.questionsAsked);
    setCorrectAnswers(response.correctAnswers);
    setLoading(false);

    if (response.isComplete) {
      setIsComplete(true);
      setFinalScore((response as typeof response & { finalScore?: number }).finalScore ?? null);
    }

    // Auto-play TTS
    setIsSpeaking(true);
    await speak(response.message, "hi");
    setIsSpeaking(false);

    setDemoStep((prev) => prev + 1);
  };

  const handleDealerMessage = async (text: string) => {
    if (!text.trim() || isComplete || loading) return;

    const dealerMessage: Message = {
      role: "dealer",
      content: text,
      timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, dealerMessage]);
    setTextInput("");

    // Get AI response
    await handleAIResponse();
  };

  const handleVoiceStop = async () => {
    const blob = await stopRecording();
    if (!blob) return;

    setLoading(true);
    let text = "";

    // Try real STT first
    try {
      const formData = new FormData();
      formData.append("audio", blob, "recording.webm");
      formData.append("language", "hi");

      const res = await fetch("/api/stt", { method: "POST", body: formData });
      const data = await res.json();
      if (data.success && data.text) {
        text = data.text;
      }
    } catch {
      // STT unavailable — fall back to demo transcriptions
    }

    // Fallback to simulated transcriptions
    if (!text) {
      await new Promise((r) => setTimeout(r, 600));
      const simulatedTranscriptions = [
        "Haan ji, main ready hoon",
        "5 litre se 50 square feet cover hota hai, 2 coat lagana padta hai, aur 10 saal ki warranty hai",
        "SmartCare ka per square feet cost kam hai, anti-fungal property hai, aur 10 saal warranty hai jo Dr. Fixit mein 5 saal hi milti hai",
        "Per square feet cost calculate karke dikhaunga, 10 saal mein dobara lagwana nahi padega, toh total cost kam aayega",
        "SmartCare ka coverage zyada hai, anti-fungal hai, aur Asian Paints ka brand trust hai",
      ];
      text = simulatedTranscriptions[Math.min(demoStep - 1, simulatedTranscriptions.length - 1)] || "Ji haan";
    }

    setLoading(false);
    await handleDealerMessage(text);
  };

  const handleDownloadCertificate = async () => {
    const { downloadCertificate } = await import("@/components/training/certificate-pdf");
    downloadCertificate({
      dealerName: "Ramesh Sharma",
      productName: "SmartCare Damp Proof",
      companyName: "Asian Paints",
      score: finalScore || 0,
      certificateNumber: `AP-WP-2026-04-${String(Math.floor(Math.random() * 99999)).padStart(5, "0")}`,
      issuedAt: new Date().toISOString(),
    });
  };

  const progressPct = totalQuestions > 0
    ? Math.round(((topicIndex * totalQuestions / totalTopics + questionsAsked) / totalQuestions) * 100)
    : (demoStep / demoResponses.length) * 100;

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-white">
      {/* Chat-style Header */}
      <div className="bg-[#075E54] text-white px-4 py-3 flex items-center gap-3 shrink-0">
        <button onClick={() => router.back()} className="p-1">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold">
          AI
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">SmartCare Damp Proof Training</p>
          <p className="text-[11px] text-white/70">Asian Paints</p>
        </div>
        {isSpeaking && (
          <Volume2 className="h-5 w-5 animate-pulse text-[#25D366]" />
        )}
      </div>

      {/* Progress Bar */}
      <div className="bg-white border-b px-4 py-2 shrink-0">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>Topic {topicIndex + 1}/{totalTopics}</span>
          <span>{Math.min(Math.round(progressPct), 100)}%</span>
        </div>
        <Progress value={Math.min(progressPct, 100)} className="h-1.5" />
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#ECE5DD]">
        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "flex",
                msg.role === "dealer" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2 text-sm shadow-sm",
                  msg.role === "ai"
                    ? "bg-white text-gray-900 rounded-tl-none"
                    : "bg-[#DCF8C6] text-gray-900 rounded-tr-none"
                )}
              >
                {msg.role === "ai" && (
                  <p className="text-[10px] font-medium text-[#075E54] mb-0.5">AI Trainer</p>
                )}
                <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                <p className={cn(
                  "text-[10px] mt-1 text-right",
                  msg.role === "ai" ? "text-gray-500" : "text-gray-600"
                )}>
                  {msg.timestamp}
                </p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Loading indicator */}
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <div className="bg-white rounded-lg rounded-tl-none px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Score Screen */}
      {isComplete && finalScore !== null && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border-t p-6 text-center space-y-4"
        >
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="h-8 w-8 text-green-600" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Your Score</p>
            <motion.p
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3, type: "spring" }}
              className="text-5xl font-bold text-[#075E54]"
            >
              {finalScore}%
            </motion.p>
            <Badge variant="success" className="mt-2">Passed!</Badge>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => router.push("/dealer")}>
              Go Home
            </Button>
            <Button className="flex-1 bg-[#075E54] hover:bg-[#064E47]" onClick={handleDownloadCertificate}>
              <Download className="mr-2 h-4 w-4" />
              Certificate
            </Button>
          </div>
        </motion.div>
      )}

      {/* Input Area */}
      {!isComplete && (
        <div className="bg-[#F0F0F0] border-t px-3 py-2 shrink-0">
          {showKeyboard ? (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                onClick={() => setShowKeyboard(false)}
              >
                <Mic className="h-5 w-5" />
              </Button>
              <Input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleDealerMessage(textInput)}
                placeholder="Type your answer..."
                className="flex-1 bg-white"
                disabled={loading}
              />
              <Button
                size="icon"
                onClick={() => handleDealerMessage(textInput)}
                disabled={!textInput.trim() || loading}
                className="shrink-0 bg-[#075E54] hover:bg-[#064E47]"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-4 py-2">
              {/* Voice Record Button */}
              <div className="flex flex-col items-center gap-2">
                <button
                  onMouseDown={startRecording}
                  onMouseUp={handleVoiceStop}
                  onTouchStart={startRecording}
                  onTouchEnd={handleVoiceStop}
                  disabled={loading}
                  className={cn(
                    "relative flex h-16 w-16 items-center justify-center rounded-full transition-all",
                    isRecording
                      ? "bg-red-500 scale-110"
                      : "bg-[#075E54] hover:bg-[#064E47]",
                    loading && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {/* Pulse animation when recording */}
                  {isRecording && (
                    <motion.div
                      className="absolute inset-0 rounded-full bg-red-500"
                      animate={{ scale: [1, 1.2 + audioLevel * 0.5], opacity: [0.6, 0] }}
                      transition={{ duration: 0.8, repeat: Infinity }}
                    />
                  )}
                  {isRecording ? (
                    <MicOff className="h-7 w-7 text-white relative z-10" />
                  ) : loading ? (
                    <Loader2 className="h-7 w-7 text-white animate-spin" />
                  ) : (
                    <Mic className="h-7 w-7 text-white" />
                  )}
                </button>
                <p className="text-xs text-muted-foreground">
                  {isRecording ? "Release to send" : loading ? "Processing..." : "Hold to speak"}
                </p>
              </div>

              {/* Toggle to keyboard */}
              <button
                onClick={() => setShowKeyboard(true)}
                className="flex flex-col items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <Keyboard className="h-6 w-6" />
                <span className="text-[10px]">Type</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
