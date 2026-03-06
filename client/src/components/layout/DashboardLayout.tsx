import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Activity,
  Bell,
  Briefcase,
  Building2,
  CircleDollarSign,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderKanban,
  Flame,
  GitBranch,
  Landmark,
  LayoutDashboard,
  Menu,
  Network,
  Route as RouteIcon,
  Search,
  Settings,
  Star,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useLanguage } from "@/contexts/LanguageContext";

type NavItemDef = {
  href: string;
  label: string;
  icon: React.ReactNode;
};

type NavSectionDef = {
  section: string;
  label: string;
  icon: React.ReactNode;
  items?: NavItemDef[];
  href?: string;
};

interface DashboardLayoutProps {
  children: React.ReactNode;
}

const buildNavSections = (
  t: (key: string, fallback?: string) => string,
): NavSectionDef[] => [
  {
    section: "industry-status",
    label: t("nav.subsystems.industryStatus", "产业态势子系统"),
    icon: <TrendingUp className="h-4 w-4" />,
    items: [
      {
        href: "/app/industry-status/dashboard",
        label: t("nav.pages.industryStatusDashboard", "产业趋势大屏"),
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
      {
        href: "/app/industry-status/hotspots",
        label: t("nav.pages.industryHotspots", "产业热点分析"),
        icon: <Flame className="h-4 w-4" />,
      },
      {
        href: "/app/industry-status/company-scoring",
        label: t("nav.pages.companyScoring", "企业竞争力评分"),
        icon: <Star className="h-4 w-4" />,
      },
      {
        href: "/app/industry-status/tech-tracks",
        label: t("nav.pages.industryTechTracks", "技术赛道分析"),
        icon: <GitBranch className="h-4 w-4" />,
      },
      {
        href: "/app/industry-status/capital-flow",
        label: t("nav.pages.industryCapitalFlow", "资本流向图"),
        icon: <CircleDollarSign className="h-4 w-4" />,
      },
    ],
  },
  {
    section: "industry-map",
    label: t("nav.subsystems.industryMap", "产业图谱子系统"),
    icon: <Network className="h-4 w-4" />,
    items: [
      {
        href: "/app/industry-map/explore",
        label: t("nav.pages.industryMapExplore", "图谱探索"),
        icon: <Network className="h-4 w-4" />,
      },
      {
        href: "/app/industry-map/path-analysis",
        label: t("nav.pages.industryMapPathAnalysis", "关系路径分析"),
        icon: <RouteIcon className="h-4 w-4" />,
      },
    ],
  },
  {
    section: "operation-monitoring",
    label: t("nav.subsystems.operationMonitoring", "运行监测子系统"),
    icon: <Activity className="h-4 w-4" />,
    items: [
      {
        href: "/app/operation-monitoring/dashboard",
        label: t("nav.pages.monitoringDashboard", "监测总览"),
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
      {
        href: "/app/operation-monitoring/companies",
        label: t("nav.pages.monitoredCompanies", "监测企业管理"),
        icon: <Building2 className="h-4 w-4" />,
      },
      {
        href: "/app/operation-monitoring/alerts",
        label: t("nav.pages.alertRules", "预警规则配置"),
        icon: <Bell className="h-4 w-4" />,
      },
      {
        href: "/app/operation-monitoring/events",
        label: t("nav.pages.riskEvents", "风险事件时间线"),
        icon: <Activity className="h-4 w-4" />,
      },
      {
        href: "/app/operation-monitoring/reports",
        label: t("nav.pages.monitoringReports", "监测报告"),
        icon: <FileText className="h-4 w-4" />,
      },
    ],
  },
  {
    section: "investment-attraction",
    label: t("nav.subsystems.investmentAttraction", "产业招商子系统"),
    icon: <Target className="h-4 w-4" />,
    items: [
      {
        href: "/app/investment-attraction/dashboard",
        label: t("nav.pages.investmentDashboard", "招商概览"),
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
      {
        href: "/app/investment-attraction/profile-config",
        label: t("nav.pages.investmentProfileConfig", "招商画像配置"),
        icon: <Target className="h-4 w-4" />,
      },
      {
        href: "/app/investment-attraction/target-selection",
        label: t("nav.pages.targetSelection", "目标企业筛选"),
        icon: <Search className="h-4 w-4" />,
      },
      {
        href: "/app/investment-attraction/project-management",
        label: t("nav.pages.projectManagement", "招商项目管理"),
        icon: <FolderKanban className="h-4 w-4" />,
      },
    ],
  },
  {
    section: "policy-service",
    label: t("nav.subsystems.policyService", "政策服务子系统"),
    icon: <Landmark className="h-4 w-4" />,
    href: "/app/policy-service",
  },
  {
    section: "enterprise-service",
    label: t("nav.subsystems.enterpriseService", "企业服务子系统"),
    icon: <Briefcase className="h-4 w-4" />,
    href: "/app/enterprise-service",
  },
];

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [location] = useLocation();
  const { t } = useLanguage();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [isResizing, setIsResizing] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    "industry-status": true,
    "industry-map": true,
    "operation-monitoring": true,
    "investment-attraction": true,
  });

  const sections = useMemo(() => buildNavSections(t), [t]);

  useEffect(() => {
    const savedWidth = localStorage.getItem("mainSidebarWidth");
    if (!savedWidth) return;
    const parsed = Number(savedWidth);
    if (Number.isFinite(parsed)) {
      setSidebarWidth(parsed);
    }
  }, []);

  const startResizing = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    if (!isResizing) return;
    setIsResizing(false);
    localStorage.setItem("mainSidebarWidth", String(sidebarWidth));
  }, [isResizing, sidebarWidth]);

  const resize = useCallback(
    (event: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = event.clientX;
      if (newWidth >= 220 && newWidth <= 400) {
        setSidebarWidth(newWidth);
      }
    },
    [isResizing],
  );

  useEffect(() => {
    window.addEventListener("mousemove", resize);
    window.addEventListener("mouseup", stopResizing);
    return () => {
      window.removeEventListener("mousemove", resize);
      window.removeEventListener("mouseup", stopResizing);
    };
  }, [resize, stopResizing]);

  const toggleSection = (section: string) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const NavItem = ({ href, label, icon }: NavItemDef) => {
    const isActive = location === href || location.startsWith(`${href}/`);
    return (
      <Link href={href}>
        <div
          className={`flex cursor-pointer items-center gap-3 rounded-lg px-4 py-2.5 text-sm transition-colors ${
            isActive
              ? "bg-primary text-primary-foreground shadow-md"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
          onClick={() => setIsMobileMenuOpen(false)}
        >
          {icon}
          <span className="font-medium">{label}</span>
        </div>
      </Link>
    );
  };

  const NavSection = ({ section, label, icon, items, href }: NavSectionDef) => {
    if (href) {
      return <NavItem href={href} label={label} icon={icon} />;
    }
    const isOpen = openSections[section];
    return (
      <Collapsible open={isOpen} onOpenChange={() => toggleSection(section)}>
        <CollapsibleTrigger className="w-full rounded-lg px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground">
          <div className="flex items-center gap-3">
            {icon}
            <span className="flex-1 text-left">{label}</span>
            {isOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-1 pl-2">
          {items?.map((item) => (
            <NavItem key={item.href} {...item} />
          ))}
        </CollapsibleContent>
      </Collapsible>
    );
  };

  const NavContent = () => (
    <div className="flex h-full flex-col">
      <div className="border-b p-6">
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-xl font-bold text-transparent">
          BioIntelligence
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("brand.tagline", "生物医药情报平台")}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {sections.map((section) => (
          <NavSection key={section.section} {...section} />
        ))}

        <div className="my-2 border-t" />

        <NavItem
          href="/app/settings"
          label={t("sidebar.settings", "系统设置")}
          icon={<Settings className="h-4 w-4" />}
        />
      </nav>

      <div className="border-t p-4 text-center text-xs text-muted-foreground">
        v4.1.0 user
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className="group relative hidden shrink-0 flex-col border-r bg-card md:flex"
        style={{ width: sidebarWidth }}
      >
        <NavContent />
        <div
          className="absolute bottom-0 right-0 top-0 z-50 w-1 cursor-col-resize transition-colors hover:bg-primary/50"
          onMouseDown={startResizing}
        >
          <div
            className={`absolute right-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-full ${
              isResizing ? "bg-primary" : "bg-border group-hover:bg-primary/50"
            }`}
          />
        </div>
      </aside>

      <div className="fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-between border-b bg-background px-4 md:hidden">
        <span className="font-bold">{t("brand.platformName", "生物医药情报平台")}</span>
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-6 w-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <NavContent />
          </SheetContent>
        </Sheet>
      </div>

      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto pt-16 md:pt-0">
        <div className="min-h-0 flex-1">{children}</div>
        {isResizing ? <div className="fixed inset-0 z-[9999] cursor-col-resize" /> : null}
      </main>
    </div>
  );
}
