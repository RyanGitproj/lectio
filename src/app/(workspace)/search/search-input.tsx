'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/field';

export function SearchInput({ initialQuery }: { initialQuery: string }) {
  const [value, setValue] = useState(initialQuery);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  // L'URL suit la frappe, avec un délai : chaque caractère ne déclenche pas
  // une requête serveur.
  useEffect(() => {
    if (value === initialQuery) return;
    const timer = setTimeout(() => {
      startTransition(() => {
        router.replace(value.trim() ? `/search?q=${encodeURIComponent(value)}` : '/search');
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [value, initialQuery, router]);

  return (
    <div className="relative">
      <Input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Un mot, un thème…"
        autoFocus
        aria-label="Rechercher dans les notes"
      />
      {pending && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-paper-600">
          …
        </span>
      )}
    </div>
  );
}
