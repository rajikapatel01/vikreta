"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Package,
  GraduationCap,
  Users,
  Megaphone,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { motion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/training", label: "Training", icon: GraduationCap },
  { href: "/dealers", label: "Dealers", icon: Users },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Geometric four-petal clover mark — the brand glyph. */
function CloverMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="6.5" r="5.5" />
      <circle cx="12" cy="17.5" r="5.5" />
      <circle cx="6.5" cy="12" r="5.5" />
      <circle cx="17.5" cy="12" r="5.5" />
    </svg>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <motion.aside
      initial={{ x: -16, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={cn(
        "glass relative my-3 ml-3 flex h-[calc(100vh-1.5rem)] flex-col rounded-[1.75rem] transition-[width] duration-300",
        collapsed ? "w-[72px]" : "w-60"
      )}
    >
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 px-4">
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-[0_4px_14px_rgba(110,43,39,0.30)]"
          style={{ background: "linear-gradient(135deg,#6e2b27,#b8512f)" }}
        >
          <CloverMark className="h-5 w-5" />
        </div>
        {!collapsed && (
          <span className="font-display text-xl font-semibold tracking-tight text-vk-maroon">
            Vikreta
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          const link = (
            <Link
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "text-white"
                  : "text-vk-ink-700 hover:text-vk-maroon"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-xl shadow-[0_4px_14px_rgba(110,43,39,0.30)]"
                  style={{ background: "linear-gradient(135deg,#6e2b27,#b8512f)" }}
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              {isActive && (
                <span className="absolute -right-[7px] top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-vk-gold" />
              )}
              <item.icon className="relative h-5 w-5 shrink-0" />
              {!collapsed && <span className="relative">{item.label}</span>}
            </Link>
          );

          if (collapsed) {
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          }

          return <div key={item.href}>{link}</div>;
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="p-3">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-500 transition-colors hover:bg-black/[0.04] hover:text-[#1a1a1a]"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </motion.aside>
  );
}
