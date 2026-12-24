import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-violet-100 text-brand-dark',
        warn: 'bg-amber-100 text-amber-800',
        done: 'bg-violet-100 text-brand',
        urgent: 'bg-red-100 text-red-700',
        outline: 'border border-violet-900/15 text-ink',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
