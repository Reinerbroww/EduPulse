"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActivePath, primaryNav } from "@/components/app/nav-config";
import { cn } from "@/lib/utils/cn";

// Desktop header navigation (lg and up). Mobile uses <MobileNav />.
export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi utama">
      <ul className="flex items-center gap-0.5">
        {primaryNav.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] px-3 text-sm font-medium no-underline transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted hover:bg-neutral-soft hover:text-ink",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
