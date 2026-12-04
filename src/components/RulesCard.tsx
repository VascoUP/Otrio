"use client";

export function RulesCard({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "space-y-4" : "space-y-5"}>
      <p className="text-sm text-slate-300 leading-relaxed">
        Each player gets <strong>3 Small</strong>, <strong>3 Medium</strong>, and{" "}
        <strong>3 Large</strong> rings. Take turns placing one ring into any empty
        matching slot on the 3×3 board. Win by completing any of these patterns:
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Same Size */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 flex flex-col items-center text-center gap-2.5">
          <svg viewBox="0 0 120 44" className="w-28 h-10" aria-hidden="true">
            {[20, 60, 100].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy={22} r={16} fill="none" stroke="#334155" strokeWidth="2" />
                <circle cx={cx} cy={22} r={10} fill="none" stroke="#f43f5e" strokeWidth="3.5" />
                <circle cx={cx} cy={22} r={4} fill="none" stroke="#334155" strokeWidth="2" />
              </g>
            ))}
          </svg>
          <div>
            <div className="text-xs font-semibold text-slate-100">Same Size Line</div>
            <div className="text-[11px] text-slate-400">
              3 small, 3 medium, or 3 large in a row
            </div>
          </div>
        </div>

        {/* Ordered S-M-L */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 flex flex-col items-center text-center gap-2.5">
          <svg viewBox="0 0 120 44" className="w-28 h-10" aria-hidden="true">
            {/* Cell 1: Small */}
            <circle cx={20} cy={22} r={16} fill="none" stroke="#334155" strokeWidth="2" />
            <circle cx={20} cy={22} r={10} fill="none" stroke="#334155" strokeWidth="2" />
            <circle cx={20} cy={22} r={4.5} fill="#14b8a6" />
            {/* Cell 2: Medium */}
            <circle cx={60} cy={22} r={16} fill="none" stroke="#334155" strokeWidth="2" />
            <circle cx={60} cy={22} r={10} fill="none" stroke="#14b8a6" strokeWidth="3.5" />
            <circle cx={60} cy={22} r={4} fill="none" stroke="#334155" strokeWidth="2" />
            {/* Cell 3: Large */}
            <circle cx={100} cy={22} r={16} fill="none" stroke="#14b8a6" strokeWidth="3.5" />
            <circle cx={100} cy={22} r={10} fill="none" stroke="#334155" strokeWidth="2" />
            <circle cx={100} cy={22} r={4} fill="none" stroke="#334155" strokeWidth="2" />
          </svg>
          <div>
            <div className="text-xs font-semibold text-slate-100">Ordered Sequence</div>
            <div className="text-[11px] text-slate-400">
              Small → Medium → Large in any line
            </div>
          </div>
        </div>

        {/* Concentric */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 flex flex-col items-center text-center gap-2.5">
          <svg viewBox="0 0 44 44" className="w-10 h-10" aria-hidden="true">
            <circle cx={22} cy={22} r={17} fill="none" stroke="#f59e0b" strokeWidth="3.5" />
            <circle cx={22} cy={22} r={11} fill="none" stroke="#f59e0b" strokeWidth="3.5" />
            <circle cx={22} cy={22} r={5} fill="#f59e0b" />
          </svg>
          <div>
            <div className="text-xs font-semibold text-slate-100">Concentric Bullseye</div>
            <div className="text-[11px] text-slate-400">
              All 3 sizes stacked in a single space
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
