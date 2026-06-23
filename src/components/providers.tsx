"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import { ToastProvider } from "@/components/ui/toast-simple";
import { CompanyProvider } from "@/lib/company-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CompanyProvider>
      <TooltipProvider delayDuration={0}>
        <ToastProvider>
          {children}
        </ToastProvider>
      </TooltipProvider>
    </CompanyProvider>
  );
}
