import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

type Variant = 'primary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'icon';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-patina-600 text-paper-50 hover:bg-patina-500 disabled:bg-ink-700',
  ghost: 'border border-ink-600 text-paper-200 hover:border-paper-600 hover:text-paper-50',
  danger: 'border border-ink-600 text-paper-400 hover:border-red-900 hover:text-red-400',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
  // Carré : la règle globale des 40 px sous pointeur grossier n'agit que sur
  // la hauteur, une icône dimensionnée en h-7 w-7 finirait ovale au doigt.
  icon: 'h-10 w-10 shrink-0 p-0 lg:h-8 lg:w-8',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

export function Button({ variant = 'ghost', size = 'md', className, ...props }: Props) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md font-medium',
        'transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}
