import type { ReactNode } from "react";

import { AccountMenu } from "@/components/app/account-menu";
import { MobileNav } from "@/components/app/mobile-nav";
import { NavLinks } from "@/components/app/nav-links";
import { Logo } from "@/components/brand/logo";
import { isDemoModeEnabled } from "@/lib/demo/fixtures";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      {isDemoModeEnabled() ? (
        <div
          role="status"
          className="border-b border-warning/30 bg-warning-soft px-4 py-1.5 text-center text-xs font-medium text-ink"
        >
          Mode demo aktif — data contoh, bukan data produksi.
        </div>
      ) : null}

      <header className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-16">
          <div className="flex items-center gap-6">
            <Logo href="/dashboard" />
            <div className="hidden lg:block">
              <NavLinks />
            </div>
          </div>
          <div className="hidden lg:block">
            <AccountMenu />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 sm:pt-8 lg:pb-12"
      >
        {children}
      </main>

      <footer className="hidden border-t border-border bg-surface lg:block">
        <div className="mx-auto w-full max-w-6xl px-6 py-4 text-xs text-muted">
          EduPulse — ruang belajar bersama.
        </div>
      </footer>

      <MobileNav />
    </div>
  );
}
