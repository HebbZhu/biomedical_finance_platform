import React from "react";
import { Link, useLocation } from "wouter";
import {
  Activity,
  BarChart3,
  Database,
  KeyRound,
  Home,
  RadioTower,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  hasPlatformCapability,
  isPlatformSuperAdmin,
  type AuthCapability,
} from "@/lib/auth";

type PlatformNavItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
  requiredCapability: AuthCapability;
  superAdminOnly?: boolean;
};

interface PlatformLayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS: PlatformNavItem[] = [
  {
    href: "/platform/transactions/governance",
    label: "Transaction Asset Governance",
    icon: <Activity className="h-4 w-4" />,
    requiredCapability: "governance.review",
  },
  {
    href: "/platform/analytics",
    label: "Platform Analytics",
    icon: <BarChart3 className="h-4 w-4" />,
    requiredCapability: "analytics.view",
  },
  {
    href: "/platform/wechat-scheduler",
    label: "WeChat Scheduler",
    icon: <RadioTower className="h-4 w-4" />,
    requiredCapability: "scheduler.manage",
  },
  {
    href: "/platform/wechat-groups",
    label: "WeChat Groups",
    icon: <Users className="h-4 w-4" />,
    requiredCapability: "scheduler.manage",
  },
  {
    href: "/platform/access",
    label: "Role Capability Access",
    icon: <KeyRound className="h-4 w-4" />,
    requiredCapability: "access.manage",
  },
  {
    href: "/platform/super-admin",
    label: "Super Admin Console",
    icon: <Database className="h-4 w-4" />,
    requiredCapability: "platform.access",
    superAdminOnly: true,
  },
];

export default function PlatformLayout({ children }: PlatformLayoutProps) {
  const [location] = useLocation();
  const superAdmin = isPlatformSuperAdmin();
  const visibleNavItems = NAV_ITEMS.filter(
    (item) =>
      hasPlatformCapability(item.requiredCapability) &&
      (!item.superAdminOnly || superAdmin),
  );

  const NavItem = ({ href, label, icon }: PlatformNavItem) => {
    const active = location === href;
    return (
      <Link href={href}>
        <div
          className={`flex cursor-pointer items-center gap-3 rounded-lg px-4 py-2.5 text-sm transition-colors ${
            active
              ? "bg-primary text-primary-foreground shadow-md"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {icon}
          <span className="font-medium">{label}</span>
        </div>
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-72 shrink-0 flex-col border-r bg-card md:flex">
        <div className="border-b p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
            <span>Platform Console</span>
          </div>
          <h1 className="mt-2 text-xl font-bold">Platform Operations</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Governance, review, scheduling and operations capabilities.
          </p>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {visibleNavItems.map((item) => (
            <NavItem key={item.href} {...item} />
          ))}

          <div className="my-2 border-t" />

          <Link href="/chat">
            <div className="flex cursor-pointer items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <Home className="h-4 w-4" />
              <span className="font-medium">Back to User App</span>
            </div>
          </Link>
        </nav>
      </aside>

      <main className="min-h-0 flex-1">
        <div className="border-b bg-card px-4 py-3 text-sm text-muted-foreground md:hidden">
          Platform Operations
        </div>
        {children}
      </main>
    </div>
  );
}
