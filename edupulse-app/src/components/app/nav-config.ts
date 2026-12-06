import {
  CalendarCheck,
  Compass,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Target,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  /** Shorter label for the mobile tab bar. */
  shortLabel?: string;
  icon: LucideIcon;
};

// Everyday destinations: shown in the desktop header and the mobile tab bar.
export const primaryNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Beranda", icon: LayoutDashboard },
  { href: "/discover", label: "Jelajahi", icon: Compass },
  { href: "/goals", label: "Tujuan", icon: Target },
  { href: "/groups", label: "Kelompok", icon: Users },
  { href: "/requests", label: "Permintaan", icon: Inbox },
  { href: "/bookings", label: "Booking", icon: CalendarCheck },
];

// Account-level destinations: grouped under the account menu.
export const accountNav: NavItem[] = [
  { href: "/profile", label: "Profil & pengaturan", shortLabel: "Profil", icon: UserRound },
  { href: "/mentor", label: "Ruang Mentor", icon: GraduationCap },
];

// The mobile tab bar has room for four items plus "Lainnya".
export const mobileTabs = primaryNav.slice(0, 4);
export const mobileMore: NavItem[] = [...primaryNav.slice(4), ...accountNav];

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
