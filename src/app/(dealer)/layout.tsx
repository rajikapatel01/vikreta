import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vikreta - Training",
  description: "AI-powered dealer training platform",
};

export default function DealerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#ECE5DD]">
      {children}
    </div>
  );
}
