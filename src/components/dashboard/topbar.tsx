"use client";

import { Bell, Search, LogOut, User, Building2, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useCompany } from "@/lib/company-context";

interface TopbarProps {
  managerName?: string;
  companyName?: string;
}

export function Topbar({ managerName = "Manager", companyName = "Company" }: TopbarProps) {
  const router = useRouter();
  const supabase = createClient();
  const { setCompany } = useCompany();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const switchCompany = () => {
    setCompany(null);
    router.push("/companies");
  };

  const initials = managerName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="glass m-3 mb-0 flex h-[60px] items-center justify-between rounded-[1.4rem] px-4">
      {/* Search */}
      <div className="relative w-80">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vk-ink-700" />
        <Input
          placeholder="Search dealers, products, campaigns..."
          className="h-10 rounded-full border border-white/60 bg-white/50 pl-10 shadow-sm focus-visible:ring-vk-gold/40"
        />
      </div>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {/* Active company + switch */}
        <button
          onClick={switchCompany}
          className="flex items-center gap-2 rounded-full border border-white/50 bg-white/50 px-3.5 py-2 text-sm shadow-sm backdrop-blur-md transition-colors hover:bg-white"
          title="Switch company"
        >
          <Building2 className="h-4 w-4 text-vk-maroon" />
          <span className="font-medium text-vk-maroon">{companyName}</span>
          <ArrowLeftRight className="h-3.5 w-3.5 text-vk-ink-700" />
        </button>

        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground flex items-center justify-center">
            3
          </span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="text-left hidden md:block">
                <p className="text-sm font-medium leading-none">{managerName}</p>
                <p className="text-xs text-muted-foreground">{companyName}</p>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={switchCompany}>
              <ArrowLeftRight className="mr-2 h-4 w-4" />
              Switch Company
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
