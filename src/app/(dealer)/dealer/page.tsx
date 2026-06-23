"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Clock, Award, ChevronRight } from "lucide-react";

const pendingTrainings = [
  {
    assignmentId: "assign-1",
    product: "SmartCare Damp Proof",
    company: "Asian Paints",
    deadline: "Apr 20, 2026",
    duration: "10 min",
    image: null,
  },
  {
    assignmentId: "assign-2",
    product: "Apex Ultima Weather Proof",
    company: "Asian Paints",
    deadline: "May 15, 2026",
    duration: "12 min",
    image: null,
  },
];

const completedTrainings = [
  { product: "Royale Luxury Emulsion", score: 82, date: "Mar 22", hasCert: true },
  { product: "Ace Exterior Emulsion", score: 72, date: "Jan 12", hasCert: true },
];

export default function DealerHomePage() {
  return (
    <div className="max-w-md mx-auto min-h-screen bg-white">
      {/* Header */}
      <div className="bg-[#075E54] text-white p-5 pb-8">
        <h1 className="text-xl font-bold">Namaste Ramesh ji!</h1>
        <p className="text-white/80 text-sm mt-1">Asian Paints Dealer Training</p>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="bg-white/10 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold">5</p>
            <p className="text-xs text-white/70">Completed</p>
          </div>
          <div className="bg-white/10 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold">78%</p>
            <p className="text-xs text-white/70">Avg Score</p>
          </div>
          <div className="bg-white/10 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold">#12</p>
            <p className="text-xs text-white/70">Your Rank</p>
          </div>
        </div>
      </div>

      <div className="p-4 -mt-4 space-y-5">
        {/* Pending Trainings */}
        <div>
          <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-3">
            Pending Trainings
          </h2>
          <div className="space-y-3">
            {pendingTrainings.map((t) => (
              <Link key={t.assignmentId} href={`/dealer/train/${t.assignmentId}`}>
                <Card className="border-l-4 border-l-[#25D366] hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-lg bg-[#075E54]/10 flex items-center justify-center text-[#075E54] text-lg font-bold">
                        {t.product[0]}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{t.product}</p>
                        <p className="text-xs text-muted-foreground">{t.company}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                            <Clock className="h-3 w-3" />{t.duration}
                          </span>
                          <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                            Due: {t.deadline}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Completed */}
        <div>
          <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-3">
            Completed
          </h2>
          <div className="space-y-3">
            {completedTrainings.map((t, i) => (
              <Card key={i}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{t.product}</p>
                      <p className="text-xs text-muted-foreground">{t.date}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="success">{t.score}%</Badge>
                    {t.hasCert && <Award className="h-4 w-4 text-yellow-500" />}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
