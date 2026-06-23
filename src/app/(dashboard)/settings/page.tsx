"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Building2, Users, Globe, Bell, Key, UserPlus } from "lucide-react";
import { useCompany } from "@/lib/company-context";

export default function SettingsPage() {
  const { company } = useCompany();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your company profile and preferences</p>
      </div>

      {/* Company Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Company Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Company Name</Label>
              <Input key={company?.id ?? "none"} defaultValue={company?.name ?? ""} placeholder="Company name" />
            </div>
            <div className="space-y-2">
              <Label>Industry</Label>
              <Select defaultValue="paints">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="paints">Paints</SelectItem>
                  <SelectItem value="electronics">Electronics</SelectItem>
                  <SelectItem value="building_materials">Building Materials</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Brand Color</Label>
              <div className="flex items-center gap-2">
                <input type="color" defaultValue="#1a73e8" className="h-9 w-12 rounded border cursor-pointer" />
                <Input defaultValue="#1a73e8" className="flex-1" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Logo</Label>
              <Button variant="outline" className="w-full">Upload Logo</Button>
            </div>
          </div>
          <Button>Save Profile</Button>
        </CardContent>
      </Card>

      {/* Team Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Members
          </CardTitle>
          <CardDescription>Manage who has access to the dashboard</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-10 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserPlus className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium">No team members yet</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Invite managers and viewers to collaborate on {company?.name ?? "this company"}&apos;s training.
            </p>
          </div>
          <Button variant="outline">Invite Team Member</Button>
        </CardContent>
      </Card>

      {/* Language */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Training Language
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Default Training Language</Label>
            <Select defaultValue="hi">
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="hi">Hindi</SelectItem>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="hinglish">Hinglish</SelectItem>
                <SelectItem value="ta">Tamil</SelectItem>
                <SelectItem value="te">Telugu</SelectItem>
                <SelectItem value="mr">Marathi</SelectItem>
                <SelectItem value="bn">Bengali</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button>Save Language</Button>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { label: "Daily training summary email", enabled: true },
            { label: "Alert when campaign completion drops below 50%", enabled: true },
            { label: "Notify when dealer scores below passing", enabled: false },
            { label: "Weekly analytics digest", enabled: true },
          ].map((n) => (
            <div key={n.label} className="flex items-center justify-between">
              <span className="text-sm">{n.label}</span>
              <input type="checkbox" defaultChecked={n.enabled} className="h-4 w-4 accent-primary" />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Training Link */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Dealer Training Access
          </CardTitle>
          <CardDescription>Share this link with dealers to access their training portal</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Dealer Portal URL</Label>
            <div className="flex gap-2">
              <Input defaultValue={typeof window !== "undefined" ? `${window.location.origin}/dealer` : "/dealer"} readOnly />
              <Button variant="outline" onClick={() => {
                if (typeof window !== "undefined") navigator.clipboard?.writeText(`${window.location.origin}/dealer`);
              }}>Copy</Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Supported Languages</Label>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary">Hindi</Badge>
              <Badge variant="secondary">English</Badge>
              <Badge variant="secondary">Hinglish</Badge>
              <Badge variant="secondary">Tamil</Badge>
              <Badge variant="secondary">Telugu</Badge>
              <Badge variant="secondary">Marathi</Badge>
              <Badge variant="secondary">Bengali</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
