import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  ChevronDown,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Menu,
  Network,
  Newspaper,
  PlusCircle,
  Settings,
  TrendingUp,
  Activity,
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
  items: NavItemDef[];
};

interface DashboardLayoutProps {
  children: React.ReactNode;
}

const NAV_SECTIONS = (t: (key: string) => string): NavSectionDef[] => [
  {
    section: "finance",
    label: t('sidebar.finance'),
    icon: <TrendingUp className="w-4 h-4" />,
    items: [
      {
        href: "/",
        label: t('sidebar.projectMonitor'),
        icon: <LayoutDashboard className="w-4 h-4" />,
      },
      {
        href: "/new-valuation",
        label: t('sidebar.newValuation'),
        icon: <PlusCircle className="w-4 h-4" />,
      },
    ],
  },
  {
    section: "knowledge",
    label: t('sidebar.knowledge'),
    icon: <BookOpen className="w-4 h-4" />,
    items: [
      {
        href: "/knowledge-graph",
        label: t('sidebar.knowledgeGraph'),
        icon: <Network className="w-4 h-4" />,
      },
      {
        href: "/documents",
        label: t('sidebar.documents'),
        icon: <FileText className="w-4 h-4" />,
      },
      {
        href: "/knowledge",
        label: t('sidebar.knowledgeChat'),
        icon: <BookOpen className="w-4 h-4" />,
      },
      {
        href: "/wechat-scheduler",
        label: t('sidebar.wechatScheduler'),
        icon: <Activity className="w-4 h-4" />,
      },
      {
        href: "/wechat-groups",
        label: t('sidebar.wechatGroups'),
        icon: <Activity className="w-4 h-4" />,
      },
    ],
  },
  {
    section: "research",
    label: t('sidebar.research'),
    icon: <Building2 className="w-4 h-4" />,
    items: [
      {
        href: "/companies",
        label: t('sidebar.companies'),
        icon: <Building2 className="w-4 h-4" />,
      },
      {
        href: "/scoring",
        label: t('sidebar.scoring'),
        icon: <TrendingUp className="w-4 h-4" />,
      },
      {
        href: "/hotspots",
        label: t('sidebar.hotspots'),
        icon: <TrendingUp className="w-4 h-4" />,
      },
    ],
  },
  {
    section: "content",
    label: t('sidebar.content'),
    icon: <Newspaper className="w-4 h-4" />,
    items: [
      {
        href: "/articles",
        label: t('sidebar.articles'),
        icon: <Newspaper className="w-4 h-4" />,
      },
      {
        href: "/content-studio",
        label: t('sidebar.contentStudio'),
        icon: <FileText className="w-4 h-4" />,
      },
    ],
  },
  {
    section: "agents",
    label: t('sidebar.agents'),
    icon: <Bot className="w-4 h-4" />,
    items: [
      { href: "/agents", label: t('sidebar.agents'), icon: <Bot className="w-4 h-4" /> },
      {
        href: "/agent-tasks",
        label: t('sidebar.agentTasks'),
        icon: <FileText className="w-4 h-4" />,
      },
    ],
  },
];

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [location] = useLocation();
  const { t } = useLanguage();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [isResizing, setIsResizing] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    finance: true,
    knowledge: true,
    research: true,
    content: true,
    agents: true,
  });

  useEffect(() => {
    const savedWidth = localStorage.getItem("mainSidebarWidth");
    if (savedWidth) {
      const parsed = Number(savedWidth);
      if (Number.isFinite(parsed)) {
        setSidebarWidth(parsed);
      }
    }
  }, []);

  const startResizing = useCallback((mouseDownEvent: React.MouseEvent) => {
    mouseDownEvent.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    if (!isResizing) return;
    setIsResizing(false);
    localStorage.setItem("mainSidebarWidth", String(sidebarWidth));
  }, [isResizing, sidebarWidth]);

  const resize = useCallback(
    (mouseMoveEvent: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = mouseMoveEvent.clientX;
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
    const isActive = location === href;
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

  const NavSection = ({ section, label, icon, items }: NavSectionDef) => {
    const isOpen = openSections[section];
    return (
      <Collapsible open={isOpen} onOpenChange={() => toggleSection(section)}>
        <CollapsibleTrigger className="w-full rounded-lg px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground">
          <div className="flex items-center gap-3">
            {icon}
            <span className="flex-1 text-left">{label}</span>
            {isOpen ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-1 pl-2">
          {items.map((item) => (
            <NavItem key={item.href} {...item} />
          ))}
        </CollapsibleContent>
      </Collapsible>
    );
  };

  const NavContent = () => {
    const sections = NAV_SECTIONS(t);
    return (
    <div className="flex h-full flex-col">
      <div className="border-b p-6">
        <h1 className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-xl font-bold text-transparent">
          BioIntelligence
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("brand.tagline", "Integrated Biomedical Intelligence Platform")}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {sections.map((section) => (
          <NavSection key={section.section} {...section} />
        ))}

        <div className="my-2 border-t" />

        <NavItem
          href="/analytics"
          label={t('sidebar.analytics')}
          icon={<BarChart3 className="w-4 h-4" />}
        />
        <NavItem
          href="/settings"
          label={t('sidebar.settings')}
          icon={<Settings className="w-4 h-4" />}
        />
      </nav>

      <div className="border-t p-4 text-center text-xs text-muted-foreground">
        v4.0.0 Unified Platform
      </div>
    </div>
  );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className="group relative hidden shrink-0 flex-col border-r bg-card md:flex"
        style={{ width: sidebarWidth }}
      >
        <NavContent />
        <div
          className="absolute right-0 top-0 bottom-0 z-50 w-1 cursor-col-resize transition-colors hover:bg-primary/50"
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
        <span className="font-bold">BioIntelligence</span>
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
        {isResizing ? (
          <div className="fixed inset-0 z-[9999] cursor-col-resize" />
        ) : null}
      </main>
    </div>
  );
}
