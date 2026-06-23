"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: LucideIcon;
  index?: number;
}

export function StatCard({ title, value, change, changeLabel, icon: Icon, index = 0 }: StatCardProps) {
  const isPositive = change !== undefined && change > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut", delay: index * 0.06 }}
      whileHover={{ y: -3 }}
      className="group rounded-2xl border border-black/[0.05] bg-card p-6 shadow-[0_1px_3px_rgba(26,26,26,0.04)] transition-shadow duration-300 hover:shadow-[0_12px_30px_-12px_rgba(26,26,26,0.18)]"
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-zinc-500">{title}</p>
          <p className="font-display text-4xl font-semibold tracking-tight text-[#1a1a1a]">
            {value}
          </p>
          {change !== undefined ? (
            <div className="flex items-center gap-1 text-xs">
              {isPositive ? (
                <TrendingUp className="h-3 w-3 text-brand-green-deep" />
              ) : (
                <TrendingDown className="h-3 w-3 text-red-500" />
              )}
              <span className={cn("font-medium", isPositive ? "text-brand-green-deep" : "text-red-500")}>
                {isPositive ? "+" : ""}{change}%
              </span>
              {changeLabel && <span className="text-zinc-400">{changeLabel}</span>}
            </div>
          ) : (
            changeLabel && <p className="text-xs text-zinc-400">{changeLabel}</p>
          )}
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1a1a1a] text-white transition-colors duration-300 group-hover:bg-black">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
}
