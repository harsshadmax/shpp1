"use client";

import { useEffect, useState } from "react";
import { NavRail, type NavItem } from "./NavRail";
import { TopBar } from "./TopBar";
import { DemoFooter } from "@/components/ui/Footer";
import { ensureHydrated, wireConnectivityListeners, setCurrentUser, useHydrated, useCurrentUser } from "@/lib/store";

export function RoleShell({
  navItems,
  title,
  actions,
  children,
}: {
  navItems: NavItem[];
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const hydrated = useHydrated();
  const user = useCurrentUser();
  const [sessionChecked, setSessionChecked] = useState(false);

  useEffect(() => {
    wireConnectivityListeners();
    void ensureHydrated();
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) setCurrentUser(data.user);
        setSessionChecked(true);
      })
      .catch(() => setSessionChecked(true));
  }, []);

  const ready = hydrated && sessionChecked && user;

  return (
    <div className="h-full flex flex-col md:flex-row">
      <NavRail items={navItems} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar title={title} actions={actions} />
        <div className="flex-1 overflow-y-auto">
          {ready ? (
            <div className="max-w-[1200px] mx-auto px-6 py-6">{children}</div>
          ) : (
            <div className="max-w-[1200px] mx-auto px-6 py-6 text-[13px] text-[var(--ink-faint)]">
              Loading registry…
            </div>
          )}
        </div>
        <DemoFooter />
      </div>
    </div>
  );
}
