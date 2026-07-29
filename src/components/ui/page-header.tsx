import Link from 'next/link';
import type { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  backTo,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  backTo?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8">
      {backTo && (
        <Link
          href={backTo.href}
          className="mb-3 inline-block text-[13px] text-paper-400 transition-colors hover:text-paper-50"
        >
          ← {backTo.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-paper-600">
              {eyebrow}
            </p>
          )}
          <h1 className="font-serif text-2xl leading-tight text-paper-50 sm:text-3xl">
            {title}
          </h1>
          {subtitle && <div className="mt-1.5 text-sm text-paper-400">{subtitle}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
