import { Code2, Sparkles } from 'lucide-react';

interface DeveloperBadgeProps {
  variant?: 'light' | 'dark';
}

export function DeveloperBadge({ variant = 'light' }: DeveloperBadgeProps) {
  const isDark = variant === 'dark';

  return (
    <footer className="mt-10 flex justify-center pb-5 print:hidden">
      <div className="animate-badge-float group relative inline-block">
        {/* Ambient soft glow behind card */}
        <div
          aria-hidden="true"
          className={`animate-gradient-flow absolute -inset-0.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-cyan-500 blur-md transition duration-500 ${
            isDark ? 'opacity-45 group-hover:opacity-80' : 'opacity-25 group-hover:opacity-55'
          }`}
        />

        {/* Animated gradient border frame */}
        <div className="animate-gradient-flow relative rounded-2xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 p-[1.5px] shadow-lg transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-[1.03]">
          <div
            className={`relative flex items-center gap-3 overflow-hidden rounded-[14px] px-4 py-2.5 backdrop-blur-xl ${
              isDark ? 'bg-slate-950/85 text-slate-100' : 'bg-white/95 text-slate-800'
            }`}
          >
            {/* Periodic diagonal glass shimmer sweep */}
            <div
              aria-hidden="true"
              className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
            />

            {/* Gradient monogram chip */}
            <div className="animate-gradient-flow relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-sm">
              <Code2 className="h-4 w-4 transition-transform duration-300 group-hover:rotate-12" />
            </div>

            {/* Two-line attribution typography */}
            <div className="leading-tight">
              <div
                className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                  isDark ? 'text-indigo-300/90' : 'text-slate-400'
                }`}
              >
                Developed by
              </div>
              <div
                className={`animate-gradient-flow bg-gradient-to-r bg-clip-text text-sm font-extrabold tracking-tight text-transparent ${
                  isDark
                    ? 'from-indigo-200 via-white to-fuchsia-200'
                    : 'from-indigo-700 via-violet-600 to-fuchsia-600'
                }`}
              >
                Anusuyadevi
              </div>
            </div>

            {/* Live sparkle status indicator */}
            <div
              className={`ml-1 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                isDark
                  ? 'border-indigo-400/30 bg-indigo-500/15 text-indigo-200'
                  : 'border-indigo-100 bg-indigo-50 text-indigo-700'
              }`}
            >
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              <Sparkles className="h-3 w-3 animate-pulse text-violet-500" />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
