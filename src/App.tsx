import { TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BrokerConnectModal } from './components/BrokerConnectModal';
import { BulkDealsNewsSection } from './components/BulkDealsNewsSection';
import { CelebrityInvestorsSection } from './components/CelebrityInvestorsSection';
import { EntityProfileView } from './components/EntityProfileView';
import { MutualFundsSection } from './components/MutualFundsSection';
import { OptionsStrategyLabSection } from './components/OptionsStrategyLabSection';
import { PoliticiansSection } from './components/PoliticiansSection';
import { ProfileXRayPanel } from './components/ProfileXRayPanel';
import { SavedStrategiesModal } from './components/SavedStrategiesModal';
import { SimulatorModal } from './components/SimulatorModal';
import { TopBar } from './components/TopBar';
import { TransactionDrawer } from './components/TransactionDrawer';
import { TransactionsFeed } from './components/TransactionsFeed';
import {
  MARKET_ARTICLES,
  NEWSPAPER_BULK_DEALS,
  RECENT_TRANSACTIONS,
  TRACKED_ENTITIES,
} from './data/indianMarketData';
import {
  FollowedAllocation,
  MarketTransaction,
  NavSection,
  TrackedEntity,
} from './types/market';
import { exportTransactionsCsv, formatCr, formatInr } from './utils/formatters';

const STORAGE_KEY = 'follow_india_followed_strategies_v1';
const WATCHLIST_KEY = 'follow_india_watchlist_tickers_v1';

const DEFAULT_FOLLOWED: FollowedAllocation[] = [
  {
    entityId: 'parag-parikh-flexi-cap',
    allocationInr: 100000,
    autoSyncOnFiling: true,
    followedAt: '2026-12-10',
  },
  {
    entityId: 'rekha-jhunjhunwala',
    allocationInr: 100000,
    autoSyncOnFiling: true,
    followedAt: '2026-12-11',
  },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedEntityId, setInspectedEntityId] = useState<string | null>(null);
  const [fullProfileId, setFullProfileId] = useState<string | null>(null);
  const [simEntityId, setSimEntityId] = useState<string | null>(null);
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [brokerModalOpen, setBrokerModalOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] =
    useState<MarketTransaction | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [followed, setFollowed] = useState<FollowedAllocation[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_FOLLOWED;
  });

  const [watchlistTickers, setWatchlistTickers] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WATCHLIST_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(followed));
    } catch {
      // ignore storage errors
    }
  }, [followed]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlistTickers));
    } catch {
      // ignore storage errors
    }
  }, [watchlistTickers]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const entityMap = useMemo(
    () => Object.fromEntries(TRACKED_ENTITIES.map((e) => [e.id, e])),
    []
  );

  const filterBySearch = (list: TrackedEntity[]) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((e) => {
      const matchesName = e.name.toLowerCase().includes(q);
      const matchesFirm = e.amcOrFirm.toLowerCase().includes(q);
      const matchesTags = e.styleTags.some((t) => t.toLowerCase().includes(q));
      const matchesHoldings = e.topHoldings.some(
        (h) =>
          h.company.toLowerCase().includes(q) || h.ticker.toLowerCase().includes(q)
      );
      return matchesName || matchesFirm || matchesTags || matchesHoldings;
    });
  };

  const allCelebrityInvestors = useMemo(
    () => TRACKED_ENTITIES.filter((e) => e.kind === 'celebrity'),
    []
  );
  const allMutualFunds = useMemo(
    () => TRACKED_ENTITIES.filter((e) => e.kind === 'mutual_fund'),
    []
  );
  const allPoliticians = useMemo(
    () => TRACKED_ENTITIES.filter((e) => e.kind === 'politician'),
    []
  );

  const filteredCelebrities = useMemo(
    () => filterBySearch(allCelebrityInvestors),
    [allCelebrityInvestors, searchQuery]
  );
  const filteredFunds = useMemo(
    () => filterBySearch(allMutualFunds),
    [allMutualFunds, searchQuery]
  );
  const filteredPoliticians = useMemo(
    () => filterBySearch(allPoliticians),
    [allPoliticians, searchQuery]
  );

  const followedIds = useMemo(
    () => new Set(followed.map((f) => f.entityId)),
    [followed]
  );
  const followedMap = useMemo(
    () => Object.fromEntries(followed.map((f) => [f.entityId, f])),
    [followed]
  );
  const watchlistSet = useMemo(() => new Set(watchlistTickers), [watchlistTickers]);

  const totalTrackedCapitalCr = useMemo(
    () =>
      allCelebrityInvestors.reduce((s, e) => s + e.aumOrNetWorthCr, 0) +
      allMutualFunds.reduce((s, e) => s + e.aumOrNetWorthCr, 0),
    [allCelebrityInvestors, allMutualFunds]
  );

  const handleToggleFollow = (entityId: string) => {
    const entity = entityMap[entityId];
    setFollowed((prev) => {
      const exists = prev.some((item) => item.entityId === entityId);
      if (exists) {
        if (entity) showToast(`Removed ${entity.shortName} from Saved Strategies.`);
        return prev.filter((item) => item.entityId !== entityId);
      }
      if (entity) showToast(`Saved ${entity.shortName} strategy to your list.`);
      return [
        ...prev,
        {
          entityId,
          allocationInr: 100000,
          autoSyncOnFiling: true,
          followedAt: new Date().toISOString().slice(0, 10),
        },
      ];
    });
  };

  const handleSaveFollowConfig = (
    entityId: string,
    allocationInr: number,
    autoSync: boolean
  ) => {
    const entity = entityMap[entityId];
    setFollowed((prev) => {
      const exists = prev.some((item) => item.entityId === entityId);
      if (exists) {
        return prev.map((item) =>
          item.entityId === entityId
            ? { ...item, allocationInr, autoSyncOnFiling: autoSync }
            : item
        );
      }
      return [
        ...prev,
        {
          entityId,
          allocationInr,
          autoSyncOnFiling: autoSync,
          followedAt: new Date().toISOString().slice(0, 10),
        },
      ];
    });
    if (entity) {
      showToast(
        `Saved "${entity.shortName}" basket (${formatInr(allocationInr)}) for Phase 2 Execution.`
      );
    }
  };

  const handleUpdateAllocation = (entityId: string, allocationInr: number) => {
    setFollowed((prev) =>
      prev.map((item) =>
        item.entityId === entityId ? { ...item, allocationInr } : item
      )
    );
  };

  const handleToggleAutoSync = (entityId: string) => {
    setFollowed((prev) =>
      prev.map((item) =>
        item.entityId === entityId
          ? { ...item, autoSyncOnFiling: !item.autoSyncOnFiling }
          : item
      )
    );
  };

  const handleUnfollow = (entityId: string) => {
    setFollowed((prev) => prev.filter((item) => item.entityId !== entityId));
  };

  const handleToggleWatchTicker = (ticker: string) => {
    setWatchlistTickers((prev) => {
      if (prev.includes(ticker)) {
        showToast(`Removed ${ticker} from stock watchlist.`);
        return prev.filter((t) => t !== ticker);
      }
      showToast(`Added ${ticker} to stock watchlist.`);
      return [...prev, ticker];
    });
  };

  const handleInspect = (entityId: string) => {
    setInspectedEntityId((prev) => (prev === entityId ? null : entityId));
  };

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setFullProfileId(null);
  };

  const fullProfileEntity = fullProfileId ? entityMap[fullProfileId] ?? null : null;
  const inspectedEntity = inspectedEntityId ? entityMap[inspectedEntityId] ?? null : null;
  const simEntity = simEntityId ? entityMap[simEntityId] ?? null : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#080D1A] text-slate-100">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        savedCount={followed.length + watchlistTickers.length}
        onOpenSavedModal={() => setSavedModalOpen(true)}
        onOpenBrokerModal={() => setBrokerModalOpen(true)}
        onExportCsv={() => exportTransactionsCsv(RECENT_TRANSACTIONS, entityMap)}
        counts={{
          all: TRACKED_ENTITIES.length,
          investors: allCelebrityInvestors.length,
          funds: allMutualFunds.length,
          politicians: allPoliticians.length,
          bulkDeals: NEWSPAPER_BULK_DEALS.length,
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        {fullProfileEntity ? (
          <EntityProfileView
            entity={fullProfileEntity}
            transactions={RECENT_TRANSACTIONS}
            followedRecord={followedMap[fullProfileEntity.id]}
            onBack={() => setFullProfileId(null)}
            onSaveFollowConfig={handleSaveFollowConfig}
            onUnfollow={handleUnfollow}
            onSelectTransaction={setSelectedTransaction}
          />
        ) : (
          <>
            {/* Hero / Market Pulse Summary Banner (Shown on Overview) */}
            {activeSection === 'all' && (
              <section className="rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#0F172A] to-slate-800/90 text-white p-6 sm:p-7 shadow-lg border border-slate-800 relative overflow-hidden">
                <div
                  className="absolute inset-0 opacity-10 pointer-events-none"
                  style={{
                    backgroundImage: 'radial-gradient(#10B981 1px, transparent 1px)',
                    backgroundSize: '20px 20px',
                  }}
                  aria-hidden="true"
                />

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="space-y-2.5 max-w-2xl">
                    <p className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                      <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Automated Indian Market Intelligence · NSE &amp; BSE</span>
                    </p>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                      Track &amp; mirror India&apos;s sharpest market minds.
                    </h1>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Monitor verified quarterly shareholding disclosures (&gt;1% stakes), monthly AMFI mutual fund filings, public ECI disclosures, and newspaper bulk deals—and simulate fractional rupee baskets in one click.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 shrink-0">
                    <div className="bg-white/5 backdrop-blur-xs border border-white/10 rounded-xl p-3.5">
                      <div className="text-[11px] font-mono uppercase text-slate-400">
                        Tracked Capital
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono text-white mt-0.5 tabular-nums">
                        {formatCr(totalTrackedCapitalCr)}
                      </div>
                      <div className="text-[11px] text-emerald-400 mt-0.5">
                        {TRACKED_ENTITIES.length} Flagship Profiles
                      </div>
                    </div>

                    <div className="bg-white/5 backdrop-blur-xs border border-white/10 rounded-xl p-3.5">
                      <div className="text-[11px] font-mono uppercase text-slate-400">
                        Recent Moves
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono text-emerald-400 mt-0.5 tabular-nums">
                        {RECENT_TRANSACTIONS.length} Filings
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        10 Investors · 10 Funds
                      </div>
                    </div>

                    <div className="col-span-2 sm:col-span-1 bg-white/5 backdrop-blur-xs border border-white/10 rounded-xl p-3.5">
                      <div className="text-[11px] font-mono uppercase text-slate-400">
                        Execution Mode
                      </div>
                      <div className="text-sm sm:text-base font-bold text-white mt-1">
                        Simulator Live
                      </div>
                      <button
                        type="button"
                        onClick={() => setBrokerModalOpen(true)}
                        className="text-[11px] text-emerald-400 hover:underline mt-1 inline-flex items-center gap-1"
                      >
                        <span>Broker API Roadmap →</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Selected Profile Inline Portfolio X-Ray */}
            {inspectedEntity && (
              <ProfileXRayPanel
                entity={inspectedEntity}
                onClose={() => setInspectedEntityId(null)}
                onSimulate={(id) => setSimEntityId(id)}
                onOpenFullProfile={(id) => setFullProfileId(id)}
              />
            )}

            {/* Section 1: 10 Celebrity Investors */}
            {(activeSection === 'all' || activeSection === 'investors') && (
              <CelebrityInvestorsSection
                investors={filteredCelebrities}
                transactions={RECENT_TRANSACTIONS}
                followedIds={followedIds}
                selectedInspectId={inspectedEntityId}
                onToggleFollow={handleToggleFollow}
                onInspect={handleInspect}
                onSimulate={(id) => setSimEntityId(id)}
                onSelectTransaction={setSelectedTransaction}
              />
            )}

            {/* Section 2: 10 Mutual Funds */}
            {(activeSection === 'all' || activeSection === 'funds') && (
              <MutualFundsSection
                funds={filteredFunds}
                transactions={RECENT_TRANSACTIONS}
                followedIds={followedIds}
                selectedInspectId={inspectedEntityId}
                onToggleFollow={handleToggleFollow}
                onSelectTransaction={setSelectedTransaction}
                onInspect={handleInspect}
                onSimulate={(id) => setSimEntityId(id)}
              />
            )}

            {/* Section 3: Politicians & Public Office Disclosures */}
            {(activeSection === 'all' || activeSection === 'politicians') && (
              <PoliticiansSection
                politicians={filteredPoliticians}
                followedIds={followedIds}
                selectedInspectId={inspectedEntityId}
                onToggleFollow={handleToggleFollow}
                onInspect={handleInspect}
                onSimulate={(id) => setSimEntityId(id)}
              />
            )}

            {/* Section 4 (4th Section): Newspaper & Bulk Deals with Linked Articles */}
            {(activeSection === 'all' || activeSection === 'bulk_deals') && (
              <BulkDealsNewsSection
                bulkDeals={NEWSPAPER_BULK_DEALS}
                articles={MARKET_ARTICLES}
                externalSearchQuery={searchQuery}
                compactBanner={activeSection === 'all'}
              />
            )}

            {/* Section 5: Options Strategy Lab & Voice AI (Dedicated Section) */}
            {activeSection === 'options_lab' && (
              <OptionsStrategyLabSection
                bulkDeals={NEWSPAPER_BULK_DEALS}
                articles={MARKET_ARTICLES}
              />
            )}

            {/* Live Filing Moves & Portfolio Transactions Feed */}
            {activeSection !== 'bulk_deals' && activeSection !== 'options_lab' && (
              <TransactionsFeed
                transactions={RECENT_TRANSACTIONS}
                entities={TRACKED_ENTITIES}
                entityMap={entityMap}
                watchlistTickers={watchlistSet}
                externalSearchQuery={searchQuery}
                selectedInspectId={inspectedEntityId}
                onSelectTransaction={setSelectedTransaction}
                onToggleWatchTicker={handleToggleWatchTicker}
                onOpenProfile={(id) => setFullProfileId(id)}
                onSimulateEntity={(id) => setSimEntityId(id)}
              />
            )}
          </>
        )}

        {/* Educational & Regulatory Footnote */}
        <footer className="rounded-2xl bg-[#0F172A] border border-slate-800 p-5 sm:p-6 space-y-4 text-xs text-slate-400">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-200">
                Indian Market Disclosure Cadence &amp; Data Sources
              </h3>
              <p className="leading-relaxed">
                <strong className="text-slate-200">1. Quarterly Shareholding Patterns:</strong> Under SEBI LODR Regulation 31, listed companies disclose shareholders holding <strong>1% or more</strong> equity within 21 days of quarter-end.
                <br />
                <strong className="text-slate-200">2. Bulk &amp; Block Deals:</strong> Executed trades exceeding 0.5% of a company&apos;s equity on NSE/BSE are reported daily post-market alongside financial press briefs.
                <br />
                <strong className="text-slate-200">3. Mutual Funds &amp; ECI Affidavits:</strong> AMCs disclose complete monthly holdings via AMFI; public office portfolios cite ECI affidavits and NSE promoter filings.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-200">
                SEBI Market Risk &amp; Prototype Disclaimer
              </h3>
              <p className="leading-relaxed">
                Investments in the securities market are subject to market risks. <strong className="text-white">follow</strong> is an informational portfolio intelligence and simulation tracker; disclosed holdings of super-investors, mutual funds, and public figures do not constitute investment advice. Automated basket execution unlocks in Phase 2 via SEBI-registered broker APIs.
              </p>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white lowercase">follow</span>
              <span>© 2026 follow Technologies India. Built for Indian equity investors.</span>
            </div>
            <div className="font-mono">
              Data Snapshot: Q3 FY27 &amp; AMFI Dec 2026
            </div>
          </div>
        </footer>
      </main>

      {/* Modals & Drawers */}
      <SimulatorModal
        entity={simEntity}
        initialAmount={
          simEntity ? followedMap[simEntity.id]?.allocationInr ?? 100000 : 100000
        }
        onClose={() => setSimEntityId(null)}
        onSaveStrategy={(entityId, amountInr) => {
          handleSaveFollowConfig(entityId, amountInr, true);
          setSimEntityId(null);
        }}
      />

      <SavedStrategiesModal
        open={savedModalOpen}
        onClose={() => setSavedModalOpen(false)}
        followed={followed}
        entityMap={entityMap}
        watchlistTickers={watchlistTickers}
        onUpdateAllocation={handleUpdateAllocation}
        onToggleAutoSync={handleToggleAutoSync}
        onUnfollow={handleUnfollow}
        onRemoveWatchTicker={handleToggleWatchTicker}
        onOpenBrokerModal={() => setBrokerModalOpen(true)}
      />

      <BrokerConnectModal
        open={brokerModalOpen}
        onClose={() => setBrokerModalOpen(false)}
        followed={followed}
        entityMap={entityMap}
      />

      <TransactionDrawer
        transaction={selectedTransaction}
        entityMap={entityMap}
        allEntities={TRACKED_ENTITIES}
        followedIds={followedIds}
        onClose={() => setSelectedTransaction(null)}
        onToggleFollow={handleToggleFollow}
        onOpenEntityProfile={(entityId) => {
          setFullProfileId(entityId);
        }}
      />

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl border border-emerald-500/40 max-w-sm">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
