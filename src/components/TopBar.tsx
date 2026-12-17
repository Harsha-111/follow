import { Bookmark, Download, Search, X } from 'lucide-react';
import { NavSection } from '../types/market';

interface TopBarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  savedCount: number;
  onOpenSavedModal: () => void;
  onOpenBrokerModal: () => void;
  onExportCsv: () => void;
  counts: {
    all: number;
    investors: number;
    funds: number;
    politicians: number;
    bulkDeals: number;
  };
}

export function TopBar({
  activeSection,
  onNavigate,
  searchQuery,
  onSearchChange,
  savedCount,
  onOpenSavedModal,
  onOpenBrokerModal,
  onExportCsv,
  counts,
}: TopBarProps) {
  const tabs: Array<{ id: NavSection; label: string; count?: number; badge?: string }> = [
    { id: 'all', label: `All Tracked (${counts.all})` },
    { id: 'investors', label: `1. Celebrity Investors (${counts.investors})` },
    { id: 'funds', label: `2. Mutual Funds (${counts.funds})` },
    { id: 'politicians', label: `3. Politicians & Public (${counts.politicians})` },
    { id: 'bulk_deals', label: `4. Newspaper & Bulk Deals (${counts.bulkDeals})` },
    { id: 'options_lab', label: '5. Options Strategy Lab', badge: 'Voice AI' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#0B101B]/95 backdrop-blur-md border-b border-slate-800/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between py-3 md:h-16 gap-3">
          {/* Brand Logo: Parallel Upward Chart Arrows + lowercase 'follow' */}
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onNavigate('all');
            }}
            className="flex items-center gap-2.5 group focus:outline-none text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-label="follow logo"
              >
                <path
                  d="M5 18L10.5 12.5"
                  stroke="#10B981"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M6.5 12.5H10.5V16.5"
                  stroke="#10B981"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M10.5 19L19 10.5"
                  stroke="#34D399"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M14 10.5H19V15.5"
                  stroke="#34D399"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 21H20"
                  stroke="#64748B"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  opacity="0.5"
                />
              </svg>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-extrabold tracking-tight text-white lowercase">
                follow
              </span>
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                IN
              </span>
            </div>
          </button>

          {/* Global Search Input */}
          <div className="relative flex-1 max-w-md order-3 md:order-2 w-full md:w-auto">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search stocks (Titan, DLF, HDFC), investors, or funds..."
              aria-label="Global search across portfolios, stocks, and bulk deals"
              className="w-full pl-9 pr-8 py-2 text-sm bg-slate-900/90 border border-slate-800 rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500/60 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear global search"
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 order-2 md:order-3">
            <button
              type="button"
              onClick={onExportCsv}
              title="Export disclosed filings CSV"
              aria-label="Export disclosed filings CSV"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">CSV</span>
            </button>

            <button
              type="button"
              onClick={onOpenSavedModal}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-700 bg-slate-800/90 text-slate-100 hover:bg-slate-800 transition-colors"
            >
              <Bookmark className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span className="hidden sm:inline">Saved</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono text-[11px] tabular-nums">
                {savedCount}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenBrokerModal}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080D1A] text-xs sm:text-sm font-bold shadow-sm transition-colors whitespace-nowrap"
            >
              <span>Connect Broker</span>
              <span className="hidden lg:inline text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#080D1A]/15 text-[#080D1A]">
                Phase 2
              </span>
            </button>
          </div>
        </div>

        {/* 4-Section Navigation Tabs Bar */}
        <div className="flex items-center justify-between gap-4 py-2.5 border-t border-slate-800/80 overflow-x-auto">
          <nav aria-label="Primary sections" className="flex items-center gap-1.5">
            {tabs.map((tab) => {
              const isActive = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-emerald-500 text-[#080D1A] shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        isActive
                          ? 'bg-[#080D1A]/15 text-[#080D1A]'
                          : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden xl:flex items-center gap-2 text-xs text-slate-400 shrink-0">
            <span className="font-mono text-slate-500">LATEST DISCLOSURES:</span>
            <span className="font-semibold text-slate-200">
              Q3 FY27 &amp; AMFI Dec 2026
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
