'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  CalendarRange,
  Users,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface StaffNavProps {
  slug: string;
}

const navItems = (slug: string) => [
  { href: `/${slug}/staff/dashboard`,    label: 'Dashboard',    Icon: LayoutDashboard },
  { href: `/${slug}/staff/calendar`,     label: 'Calendar',     Icon: CalendarDays },
  { href: `/${slug}/staff/appointments`, label: 'Appointments', Icon: CalendarRange },
  { href: `/${slug}/staff/clients`,      label: 'Clients',      Icon: Users, disabled: true },
  { href: `/${slug}/staff/settings`,     label: 'Settings',     Icon: Settings },
];

export function StaffSidebarNav({ slug }: StaffNavProps) {
  const pathname = usePathname();
  const items = navItems(slug);

  return (
    <nav className="flex flex-1 flex-col gap-0.5 p-3">
      {items.map(({ href, label, Icon, disabled }) => {
        const isActive = !disabled && pathname.startsWith(href);
        const className = cn(
          'flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          disabled
            ? 'cursor-not-allowed text-sidebar-foreground/40'
            : isActive
              ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-2xs'
              : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground font-medium'
        );
        const content = (
          <>
            <Icon className="size-4 shrink-0" />
            {label}
          </>
        );

        return (
          disabled ? (
            <button key={href} type="button" disabled className={className}>
              {content}
            </button>
          ) : (
            <Link key={href} href={href} className={className}>
              {content}
            </Link>
          )
        );
      })}
    </nav>
  );
}

export function StaffMobileNav({ slug }: StaffNavProps) {
  const pathname = usePathname();
  const items = navItems(slug);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex md:hidden border-t border-border bg-background/95 backdrop-blur">
      {items.map(({ href, label, Icon, disabled }) => {
        const isActive = !disabled && pathname.startsWith(href);
        const className = cn(
          'flex flex-1 flex-col items-center gap-0.5 py-2.5 transition-colors focus-visible:outline-none',
          disabled
            ? 'cursor-not-allowed text-muted-foreground/50'
            : isActive ? 'text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'
        );
        const content = (
          <>
            <Icon className={cn('size-4', isActive && 'text-primary')} />
            <span className="text-[9px]">{label}</span>
          </>
        );

        return (
          disabled ? (
            <button key={href} type="button" disabled className={className}>
              {content}
            </button>
          ) : (
            <Link key={href} href={href} className={className}>
              {content}
            </Link>
          )
        );
      })}
    </nav>
  );
}

