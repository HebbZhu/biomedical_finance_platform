import React from "react";
import { Link, useLocation } from "wouter";
import {
  Activity,
  BarChart3,
  Database,
  Home,
  KeyRound,
  ListChecks,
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

type PlatformNavGroup = {
  title: string;
  items: PlatformNavItem[];
};

interface PlatformLayoutProps {
  children: React.ReactNode;
}

const NAV_GROUPS: PlatformNavGroup[] = [
  {
    title: "全局观察",
    items: [
      {
        href: "/platform/analytics",
        label: "平台总览",
        icon: <BarChart3 className="h-4 w-4" />,
        requiredCapability: "analytics.view",
      },
      {
        href: "/platform/data-governance",
        label: "数据治理总览",
        icon: <Database className="h-4 w-4" />,
        requiredCapability: "analytics.view",
      },
    ],
  },
  {
    title: "数据与审核",
    items: [
      {
        href: "/platform/transactions/governance",
        label: "数据审核中心",
        icon: <Activity className="h-4 w-4" />,
        requiredCapability: "governance.review",
      },
      {
        href: "/platform/access",
        label: "权限与角色",
        icon: <KeyRound className="h-4 w-4" />,
        requiredCapability: "access.manage",
      },
    ],
  },
  {
    title: "用户日志",
    items: [
      {
        href: "/platform/operations",
        label: "用户操作日志",
        icon: <ListChecks className="h-4 w-4" />,
        requiredCapability: "analytics.view",
      },
    ],
  },
  {
    title: "调度与采集",
    items: [
      {
        href: "/platform/wechat-scheduler",
        label: "微信调度",
        icon: <RadioTower className="h-4 w-4" />,
        requiredCapability: "scheduler.manage",
      },
      {
        href: "/platform/wechat-groups",
        label: "微信分组",
        icon: <Users className="h-4 w-4" />,
        requiredCapability: "scheduler.manage",
      },
      {
        href: "/platform/super-admin",
        label: "超级管理台",
        icon: <ShieldCheck className="h-4 w-4" />,
        requiredCapability: "platform.access",
        superAdminOnly: true,
      },
    ],
  },
];

export default function PlatformLayout({ children }: PlatformLayoutProps) {
  const [location] = useLocation();
  const superAdmin = isPlatformSuperAdmin();

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        hasPlatformCapability(item.requiredCapability) &&
        (!item.superAdminOnly || superAdmin),
    ),
  })).filter((group) => group.items.length > 0);

  const NavItem = ({ href, label, icon }: PlatformNavItem) => {
    const active = location === href || location.startsWith(`${href}/`);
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
      <aside className="hidden w-80 shrink-0 flex-col border-r bg-card md:flex">
        <div className="border-b p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
            <span>Platform Console</span>
          </div>
          <h1 className="mt-2 text-xl font-bold">团队内部工作台</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            全局观察、数据治理、审核中心、用户操作日志。
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          {visibleGroups.map((group) => (
            <section key={group.title} className="mb-5">
              <h2 className="mb-2 px-2 text-xs font-semibold tracking-wide text-muted-foreground">
                {group.title}
              </h2>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <NavItem key={item.href} {...item} />
                ))}
              </div>
            </section>
          ))}

          <div className="my-3 border-t" />

          <Link href="/app/chat">
            <div className="flex cursor-pointer items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <Home className="h-4 w-4" />
              <span className="font-medium">返回用户端</span>
            </div>
          </Link>
        </nav>
      </aside>

      <main className="min-h-0 flex-1">
        <div className="border-b bg-card px-4 py-3 text-sm text-muted-foreground md:hidden">
          团队内部工作台
        </div>
        {children}
      </main>
    </div>
  );
}

