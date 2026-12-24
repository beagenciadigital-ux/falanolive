import * as React from 'react';
import { cn } from '@/lib/utils';

// shadcn/ui Input — alvo de toque grande e foco bem visível no celular.
const inputClassName =
  'flex min-h-[52px] w-full rounded-xl border border-violet-900/20 bg-white px-4 py-3 text-base text-ink shadow-sm outline-none transition placeholder:text-slate-400 hover:border-brand/60 focus:border-brand focus:ring-4 focus:ring-violet-600/25 focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-violet-600/25 disabled:cursor-not-allowed disabled:opacity-50';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input type={type} className={cn(inputClassName, className)} ref={ref} {...props} />
  ),
);
Input.displayName = 'Input';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea className={cn(inputClassName, 'min-h-[120px] leading-relaxed', className)} ref={ref} {...props} />
  ),
);
Textarea.displayName = 'Textarea';

export { Input, Textarea, inputClassName };
