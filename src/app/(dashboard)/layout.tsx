"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { VikretaBackground } from "@/components/dashboard/vikreta-bg";
import { useCompany } from "@/lib/company-context";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { company, ready } = useCompany();
  const router = useRouter();

  // No company chosen yet → send the manager to the selector.
  useEffect(() => {
    if (ready && !company) router.replace("/companies");
  }, [ready, company, router]);

  if (!ready || !company) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <>
      <VikretaBackground />
      <div className="relative z-10 flex h-screen overflow-hidden">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Topbar managerName="Manager" companyName={company.name} />
          <main className="flex-1 overflow-y-auto p-6 md:p-8">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
