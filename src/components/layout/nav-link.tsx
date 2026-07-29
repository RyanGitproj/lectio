'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';

export function NavLink({
  href,
  label,
  exact,
  variant = 'side',
}: {
  href: string;
  label: string;
  exact: boolean;
  variant?: 'side' | 'tab';
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname.startsWith(href);

  if (variant === 'tab') {
    return (
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex flex-1 items-center justify-center py-3 text-[13px] transition-colors',
          active ? 'text-patina-400' : 'text-paper-600',
        )}
      >
        {label}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'rounded-md px-3 py-2 text-sm transition-colors',
        active ? 'bg-ink-850 text-paper-50' : 'text-paper-400 hover:text-paper-50',
      )}
    >
      {label}
    </Link>
  );
}
