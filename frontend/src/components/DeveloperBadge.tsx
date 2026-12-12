import { Code2 } from 'lucide-react';

interface DeveloperBadgeProps {
  variant?: 'light' | 'dark';
}

export function DeveloperBadge({ variant = 'light' }: DeveloperBadgeProps) {
  const isDark = variant === 'dark';

  return (
    <footer className="mt-10 flex justify-center pb-4 print:hidden">
      <div
        className={`animate-badge-float inline-flex items-center gap-2.5 rounded-full border px-4 py-1.5 text-xs font-medium shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
          isDark
            ? 'border-indigo-400/25 bg-white/10 text-indigo-100 backdrop-blur-md'
            : 'border-slate-200/90 bg-white/90 text-slate-600 backdrop-blur-sm'
        }`}
      >
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-500" />
        </span>
        <Code2 className={`h-3.5 w-3.5 ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`} />
        <span>
          Developed by{' '}
          <strong className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Anusuyadevi
          </strong>
        </span>
      </div>
    </footer>
  );
}
