import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronRight,
  Flame,
  Menu,
  MessageSquare,
  PenSquare,
  Settings,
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

const buildNavSections = (
  t: (key: string, fallback?: string) => string,
): NavSectionDef[] => [
  {
    section: "main",
    label: "",
    icon: null,
    items: [
      {
        href: "/chat",
        label: t("sidebar.chat", "Chat"),
        icon: <MessageSquare className="h-4 w-4" />,
      },
    ],
  },
  {
    section: "user_domain",
    label: t("sidebar.domains", "Business"),
    icon: null,
    items: [
      {
        href: "/intelligence",
        label: t("sidebar.intelligence", "Intelligence"),
        icon: <Building2 className="h-4 w-4" />,
      },
      {
        href: "/hotspots",
        label: t("sidebar.hotspots", "Hotspots"),
        icon: <Flame className="h-4 w-4" />,
      },
      {
        href: "/content-studio",
        label: t("sidebar.contentStudio", "Content Studio"),
        icon: <PenSquare className="h-4 w-4" />,
      },
      {
        href: "/knowledge",
        label: t("sidebar.knowledge", "Knowledge"),
        icon: <BookOpen className="h-4 w-4" />,
      },
      {
        href: "/valuation",
        label: t("sidebar.valuation", "Valuation"),
        icon: <BarChart3 className="h-4 w-4" />,
      },
    ],
  },
  {
    section: "subscriptions",
    label: t("sidebar.subscriptions", "Subscriptions"),
    icon: null,
    items: [
      {
        href: "/subscriptions",
        label: t("sidebar.mySubscriptions", "My Subscriptions"),
        icon: <Bell className="h-4 w-4" />,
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
    main: true,
    user_domain: true,
    subscriptions: true,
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
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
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

  const NavContent = () => (
    <div className="flex h-full flex-col">
      <div className="border-b p-6">
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-xl font-bold text-transparent">
          BioIntelligence
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("brand.tagline", "Biomedical Intelligence Platform")}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {sections.map((section) => (
          <NavSection key={section.section} {...section} />
        ))}

        <div className="my-2 border-t" />

        <NavItem
          href="/settings"
          label={t("sidebar.settings", "Settings")}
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
        <span className="font-bold">
          {t("brand.platformName", "BioIntelligence")}
        </span>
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
