"use client";

// In-browser WhatsApp simulator. Plays the exact MCQ-over-WhatsApp flow
// (invite -> one question at a time -> scoring -> pass/fail) using the SAME
// scoring rule and Hindi wording as src/lib/mcq.ts, but with no Meta account.
// When a real WhatsApp test number is provisioned, the live flow in mcq.ts
// produces the identical conversation.

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { FileText, RotateCcw, Check, CheckCheck } from "lucide-react";

export type SimQuestion = {
  prompt: string;
  options: string[];
  correct_index: number;
  topic?: string;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

// Fallback set so the simulator always runs, even before a test is generated.
export const SAMPLE_QUESTIONS: SimQuestion[] = [
  {
    prompt: "Customer pooche SmartCare Damp Proof kitne area mein lagega — 5 litre mein?",
    options: ["25 sq ft", "50 sq ft", "100 sq ft", "10 sq ft"],
    correct_index: 1,
    topic: "Product Features",
  },
  {
    prompt: "SmartCare Damp Proof ki warranty kitne saal ki hai?",
    options: ["2 saal", "5 saal", "10 saal", "Koi warranty nahi"],
    correct_index: 2,
    topic: "Product Features",
  },
  {
    prompt: "Dr. Fixit ke muqable SmartCare ka unique fayda kya hai?",
    options: ["Sasta hai", "Anti-fungal protection", "Sirf white colour", "Jaldi sukhta hai"],
    correct_index: 1,
    topic: "Competitor Comparison",
  },
  {
    prompt: "Customer bole 'mehenga hai' — best response kya hai?",
    options: ["Discount de do", "Per sq ft cost aur 10 saal ki bachat samjhao", "Dusra product becho", "Kuch mat bolo"],
    correct_index: 1,
    topic: "Objection Handling",
  },
  {
    prompt: "SmartCare lagane ke liye kya chahiye?",
    options: ["Special machine", "Sirf roller ya brush", "Plumber ko bulao", "2 din ki training"],
    correct_index: 1,
    topic: "Application",
  },
];

type Bubble =
  | { kind: "in"; text: string }
  | { kind: "out"; text: string }
  | { kind: "doc"; text: string }
  | { kind: "options"; qIndex: number };

interface Props {
  questions: SimQuestion[];
  productName: string;
  passMark: number;
  dealerName?: string;
}

export function WhatsAppSimulator({ questions, productName, passMark, dealerName = "Ramesh ji" }: Props) {
  const qs = questions.length > 0 ? questions : SAMPLE_QUESTIONS;
  const total = qs.length;

  const passNeeded = Math.ceil((passMark / 100) * total);
  const buildInitial = useCallback(
    (): Bubble[] => [
      { kind: "in", text: `Namaste ${dealerName}! 🙏 Vikreta se aapka *${productName}* training program.` },
      { kind: "doc", text: `${productName} — Training Guide.pdf` },
      { kind: "in", text: `Voice call complete! Ab ek chhota sa test — ${total} sawaal. ${passMark}% (${passNeeded}/${total}) sahi chahiye pass hone ke liye. Chaliye shuru karte hain 👇` },
      { kind: "in", text: `*Sawaal 1/${total}*\n${qs[0].prompt}` },
      { kind: "options", qIndex: 0 },
    ],
    [dealerName, productName, qs, total, passMark, passNeeded]
  );

  const [bubbles, setBubbles] = useState<Bubble[]>(buildInitial);
  const [current, setCurrent] = useState(0); // index of question awaiting an answer
  const [answers, setAnswers] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const start = useCallback(() => {
    setAnswers([]);
    setDone(false);
    setCurrent(0);
    setBubbles(buildInitial());
  }, [buildInitial]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [bubbles]);

  const answer = (qIndex: number, optIndex: number) => {
    if (qIndex !== current || done) return;
    const q = qs[qIndex];
    const nextAnswers = [...answers, optIndex];
    setAnswers(nextAnswers);

    const newBubbles: Bubble[] = [
      ...bubbles.filter((b) => !(b.kind === "options" && b.qIndex === qIndex)),
      { kind: "out", text: `${LETTERS[optIndex]}. ${q.options[optIndex]}` },
    ];

    const next = qIndex + 1;
    if (next < total) {
      newBubbles.push({ kind: "in", text: `*Sawaal ${next + 1}/${total}*\n${qs[next].prompt}` });
      newBubbles.push({ kind: "options", qIndex: next });
      setBubbles(newBubbles);
      setCurrent(next);
    } else {
      // Finalize — same scoring as mcq.ts recordAnswer()
      const correct = nextAnswers.filter((sel, i) => sel === qs[i].correct_index).length;
      const score = Math.round((correct / total) * 100);
      const passed = score >= passMark;
      const msg = passed
        ? `Shabaash! 🎉 Aapne ${correct}/${total} sahi jawab diye (${score}%). Aap pass ho gaye! Certificate bheja ja raha hai.`
        : `Aapne ${correct}/${total} sahi jawab diye (${score}%). Thoda aur practice karein — dobara koshish kar sakte hain.`;
      newBubbles.push({ kind: "in", text: msg });
      setBubbles(newBubbles);
      setCurrent(next);
      setDone(true);
    }
  };

  const correctCount = done
    ? answers.filter((sel, i) => sel === qs[i].correct_index).length
    : 0;
  const score = done ? Math.round((correctCount / total) * 100) : 0;
  const passed = done && score >= passMark;

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Phone frame */}
      <div className="w-full max-w-[440px] overflow-hidden rounded-[2rem] border-8 border-neutral-800 bg-[#0b141a] shadow-xl">
        {/* WhatsApp header */}
        <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-sm font-semibold">
            VK
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">Vikreta</div>
            <div className="text-[11px] text-white/70">business account</div>
          </div>
        </div>

        {/* Chat area */}
        <div
          ref={scrollRef}
          className="h-[560px] space-y-2 overflow-y-auto bg-[#0b141a] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22><circle cx=%222%22 cy=%222%22 r=%221%22 fill=%22%23ffffff08%22/></svg>')] px-3 py-4"
        >
          {bubbles.map((b, i) => {
            if (b.kind === "options") {
              const q = qs[b.qIndex];
              const answerable = b.qIndex === current && !done;
              return (
                <div key={i} className="flex flex-col gap-1 pl-1">
                  {q.options.map((opt, oi) => (
                    <button
                      key={oi}
                      disabled={!answerable}
                      onClick={() => answer(b.qIndex, oi)}
                      className="w-[88%] rounded-lg border border-white/10 bg-[#1f2c34] px-3 py-2.5 text-left text-[15px] text-[#e9edef] transition hover:bg-[#2a3942] disabled:opacity-60"
                    >
                      <span className="mr-2 font-semibold text-[#25d366]">{LETTERS[oi]}.</span>
                      {opt}
                    </button>
                  ))}
                  <div className="pl-1 text-[11px] text-white/40">Jawab chunein · tap an option</div>
                </div>
              );
            }
            if (b.kind === "doc") {
              return (
                <div key={i} className="flex justify-start">
                  <div className="flex max-w-[80%] items-center gap-2 rounded-lg rounded-tl-none bg-[#1f2c34] px-3 py-2">
                    <FileText className="h-7 w-7 shrink-0 text-[#25d366]" />
                    <span className="text-[12px] text-[#e9edef]">{b.text}</span>
                  </div>
                </div>
              );
            }
            const out = b.kind === "out";
            return (
              <div key={i} className={`flex ${out ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] whitespace-pre-line rounded-lg px-3 py-2 text-[15px] leading-snug ${
                    out
                      ? "rounded-tr-none bg-[#005c4b] text-[#e9edef]"
                      : "rounded-tl-none bg-[#1f2c34] text-[#e9edef]"
                  }`}
                >
                  {renderWhatsApp(b.text)}
                  {out && <CheckCheck className="ml-1 inline h-3 w-3 align-text-bottom text-[#53bdeb]" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Result + controls */}
      {done && (
        <div
          className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ${
            passed ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
          }`}
        >
          {passed ? <Check className="h-4 w-4" /> : null}
          {passed ? "Passed" : "Failed"} · {correctCount}/{total} correct ({score}%)
        </div>
      )}
      <Button variant="outline" size="sm" onClick={start}>
        <RotateCcw className="mr-2 h-4 w-4" />
        Restart simulation
      </Button>
    </div>
  );
}

// Minimal WhatsApp markdown: *bold*.
function renderWhatsApp(text: string) {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.map((p, i) =>
    p.startsWith("*") && p.endsWith("*") && p.length > 2 ? (
      <strong key={i}>{p.slice(1, -1)}</strong>
    ) : (
      <span key={i}>{p}</span>
    )
  );
}
