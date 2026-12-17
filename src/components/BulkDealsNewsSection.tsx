import { ArrowUpDown, ArrowUpRight, BookOpen, Newspaper, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EDITORIAL_NEWS_IMAGE } from '../data/indianMarketData';
import { MarketArticle, NewspaperBulkDeal } from '../types/market';
import {
  formatCompactNumber,
  formatCr,
  formatDateShort,
  formatInr,
} from '../utils/formatters';
import { DealSideSignal } from './ActionBadge';

interface BulkDealsNewsSectionProps {
  bulkDeals: NewspaperBulkDeal[];
  articles: MarketArticle[];
  externalSearchQuery?: string;
  compactBanner?: boolean;
}

type BulkSortOption = 'date_desc' | 'date_asc' | 'quantity_desc' | 'value_desc';

export function BulkDealsNewsSection({
  bulkDeals,
  articles,
  externalSearchQuery = '',
  compactBanner = false,
}: BulkDealsNewsSectionProps) {
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [paperFilter, setPaperFilter] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [sortBy, setSortBy] = useState<BulkSortOption>('date_desc');
  const [activeArticle, setActiveArticle] = useState<MarketArticle | null>(null);
  const [highlightedDealId, setHighlightedDealId] = useState<string | null>(null);

  const articleMap = useMemo(
    () => Object.fromEntries(articles.map((a) => [a.id, a])),
    [articles]
  );

  const combinedSearch = (localSearch || externalSearchQuery).trim().toLowerCase();

  const filteredDeals = useMemo(() => {
    return bulkDeals
      .filter((deal) => {
        if (sideFilter !== 'ALL' && deal.side !== sideFilter) return false;
        if (paperFilter !== 'ALL' && deal.newspaperSource !== paperFilter) return false;
        if (combinedSearch) {
          const matchesCompany = deal.company.toLowerCase().includes(combinedSearch);
          const matchesTicker = deal.ticker.toLowerCase().includes(combinedSearch);
          const matchesClient = deal.clientName.toLowerCase().includes(combinedSearch);
          const matchesHeadline = deal.headline.toLowerCase().includes(combinedSearch);
          const linkedTitle =
            articleMap[deal.linkedArticleId]?.title.toLowerCase() ?? '';
          if (
            !matchesCompany &&
            !matchesTicker &&
            !matchesClient &&
            !matchesHeadline &&
            !linkedTitle.includes(combinedSearch)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
        if (sortBy === 'quantity_desc') return b.quantity - a.quantity;
        if (sortBy === 'value_desc') return b.valueCr - a.valueCr;
        return b.date.localeCompare(a.date);
      });
  }, [bulkDeals, sideFilter, paperFilter, combinedSearch, sortBy, articleMap]);

  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      if (paperFilter !== 'ALL' && art.publication !== paperFilter) return false;
      if (combinedSearch) {
        const hay = `${art.title} ${art.summary} ${art.publication} ${art.relatedTickers.join(' ')}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [articles, paperFilter, combinedSearch]);

  const totals = useMemo(() => {
    const buyTotal = bulkDeals
      .filter((d) => d.side === 'BUY')
      .reduce((sum, d) => sum + d.valueCr, 0);
    const sellTotal = bulkDeals
      .filter((d) => d.side === 'SELL')
      .reduce((sum, d) => sum + d.valueCr, 0);
    return { buyTotal, sellTotal };
  }, [bulkDeals]);

  const openLinkedArticle = (articleId: string, dealId?: string) => {
    const art = articleMap[articleId];
    if (!art) return;
    setHighlightedDealId(dealId ?? null);
    setActiveArticle(art);
  };

  return (
    <section className="space-y-6" id="newspaper-bulk-deals-section">
      {/* Editorial Header Banner */}
      <div
        className={`relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0B101B] flex items-end ${
          compactBanner ? 'min-h-[175px]' : 'min-h-[210px]'
        }`}
      >
        <img
          src={EDITORIAL_NEWS_IMAGE}
          alt="Indian financial newspaper market broadsheets and equity ledger"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#080D1A] via-[#080D1A]/75 to-[#080D1A]/35"
          aria-hidden="true"
        />
        <div className="relative z-10 p-5 sm:p-7 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold">
              Section 4 · NSE &amp; BSE Bulk Deals + Linked Financial Press
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
              Newspaper Bulk &amp; Block Deals with Linked Articles
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every exchange bulk and block deal (&gt;0.5% equity or institutional blocks) is paired directly with its linked coverage from The Economic Times, Mint, Business Standard, and Moneycontrol.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="bg-emerald-950/65 backdrop-blur-xs border border-emerald-700/60 rounded-xl px-4 py-3">
              <span className="text-[11px] text-emerald-300 font-medium block">
                Disclosed Buys (Green)
              </span>
              <span className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                {formatCr(totals.buyTotal)}
              </span>
            </div>
            <div className="bg-red-950/65 backdrop-blur-xs border border-red-700/60 rounded-xl px-4 py-3">
              <span className="text-[11px] text-red-300 font-medium block">
                Disclosed Sells (Red)
              </span>
              <span className="font-mono text-lg font-semibold text-red-400 tabular-nums">
                {formatCr(totals.sellTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filter bulk deals by stock, client desk, or article..."
            aria-label="Filter bulk deals"
            className="w-full pl-9 pr-8 py-2 text-sm bg-[#080D1A] border border-slate-800 rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
          />
          {localSearch && (
            <button
              type="button"
              onClick={() => setLocalSearch('')}
              aria-label="Clear bulk deal search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-[#080D1A] border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setSideFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                sideFilter === 'ALL'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Deals
            </button>
            <button
              type="button"
              onClick={() => setSideFilter('BUY')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                sideFilter === 'BUY'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-400 hover:bg-emerald-950/60'
              }`}
            >
              Buys Only
            </button>
            <button
              type="button"
              onClick={() => setSideFilter('SELL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                sideFilter === 'SELL'
                  ? 'bg-red-600 text-white'
                  : 'text-red-400 hover:bg-red-950/60'
              }`}
            >
              Sells Only
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#080D1A] border border-slate-800 rounded-xl">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as BulkSortOption)}
              aria-label="Sort bulk deals"
              className="text-xs font-medium bg-transparent text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="date_desc" className="bg-[#080D1A]">
                Sort: Date (Newest)
              </option>
              <option value="date_asc" className="bg-[#080D1A]">
                Sort: Date (Oldest)
              </option>
              <option value="quantity_desc" className="bg-[#080D1A]">
                Sort: Quantity (High → Low)
              </option>
              <option value="value_desc" className="bg-[#080D1A]">
                Sort: Value ₹ Cr (High → Low)
              </option>
            </select>
          </div>

          <select
            value={paperFilter}
            onChange={(e) => setPaperFilter(e.target.value)}
            aria-label="Filter by newspaper publication"
            className="px-3 py-2 text-xs font-medium bg-[#080D1A] border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-emerald-500/60"
          >
            <option value="ALL">All Financial Press</option>
            <option value="The Economic Times">The Economic Times</option>
            <option value="Mint">Mint</option>
            <option value="Business Standard">Business Standard</option>
            <option value="Moneycontrol">Moneycontrol</option>
          </select>
        </div>
      </div>

      {/* Bulk Deals Ledger Table with Clickable Linked Articles */}
      <div className="bg-[#0F172A] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-white">
              Exchange Bulk &amp; Block Deal Tape
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {filteredDeals.length} deals shown · Click any linked article to read
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#080D1A]/70 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">Date of Disclosure</th>
                <th className="py-3 px-3 whitespace-nowrap">Stock &amp; Client Desk</th>
                <th className="py-3 px-3 whitespace-nowrap">Side</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Quantity</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Deal Price</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Value</th>
                <th className="py-3 pl-3 pr-5 whitespace-nowrap">Linked Newspaper Article</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {filteredDeals.map((deal) => {
                const linkedArticle = articleMap[deal.linkedArticleId];
                return (
                  <tr
                    key={deal.id}
                    className={
                      deal.side === 'BUY'
                        ? 'hover:bg-emerald-950/25 transition-colors'
                        : 'hover:bg-red-950/25 transition-colors'
                    }
                  >
                    <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                      <span className="font-mono text-slate-200 tabular-nums block">
                        {formatDateShort(deal.date)}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {deal.exchange} · {deal.dealType} · {deal.equityPct.toFixed(2)}%
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-slate-100">
                        {deal.company}{' '}
                        <span className="font-mono text-[11px] text-slate-400">
                          ({deal.ticker})
                        </span>
                      </div>
                      <div className="text-slate-400 mt-0.5">{deal.clientName}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <DealSideSignal side={deal.side} />
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {formatCompactNumber(deal.quantity)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {formatInr(deal.avgPriceInr, 2)}
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        deal.side === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {formatCr(deal.valueCr)}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 max-w-xs">
                      <div className="text-[11px] font-semibold text-slate-200">
                        {deal.newspaperSource}
                      </div>
                      <p className="text-slate-400 truncate mt-0.5" title={deal.headline}>
                        {deal.headline}
                      </p>
                      {linkedArticle && (
                        <button
                          type="button"
                          onClick={() => openLinkedArticle(linkedArticle.id, deal.id)}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                        >
                          <BookOpen className="w-3 h-3" aria-hidden="true" />
                          <span>Read Linked Article</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Linked Newspaper Articles Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-white">
            Linked Newspaper Articles &amp; Market Briefs ({filteredArticles.length})
          </h3>
          <span className="text-xs text-slate-400">
            Each brief links directly to the exchange bulk &amp; block deals above
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredArticles.map((article) => {
            const linkedDeals = bulkDeals.filter((d) =>
              article.relatedBulkDealIds.includes(d.id)
            );
            return (
              <article
                key={article.id}
                className="bg-[#0F172A] border border-slate-800 hover:border-slate-600 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                    <span className="font-semibold text-emerald-400">
                      {article.publication}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Disclosed {formatDateShort(article.publishedDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{article.readMinutes} min read</span>
                  </div>

                  <h4 className="font-display text-base font-bold text-white leading-snug">
                    {article.title}
                  </h4>

                  <p className="text-sm text-slate-300 leading-relaxed">
                    {article.summary}
                  </p>

                  {linkedDeals.length > 0 && (
                    <div className="pt-2 space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                        Linked Bulk / Block Deals ({linkedDeals.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {linkedDeals.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => openLinkedArticle(article.id, d.id)}
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                              d.side === 'BUY'
                                ? 'bg-emerald-950/50 border-emerald-700/70 text-emerald-300 hover:bg-emerald-950'
                                : 'bg-red-950/50 border-red-700/70 text-red-300 hover:bg-red-950'
                            }`}
                          >
                            <span>{d.side}</span>
                            <span className="font-semibold text-white">{d.ticker}</span>
                            <span>{formatCr(d.valueCr)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] text-slate-400 truncate">
                    {article.relatedTickers.join(' · ')}
                  </span>

                  <button
                    type="button"
                    onClick={() => openLinkedArticle(article.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Read Full Brief</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Article Reader Drawer */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setActiveArticle(null)}
            aria-hidden="true"
          />
          <aside
            className="relative w-full max-w-xl bg-[#0F172A] h-full border-l border-slate-800 flex flex-col z-10 overflow-hidden"
            aria-label="Market Article Brief"
          >
            <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-semibold text-emerald-400">
                    {activeArticle.publication}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeArticle.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Disclosed {formatDateShort(activeArticle.publishedDate)}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold text-white mt-1.5 leading-snug">
                  {activeArticle.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                aria-label="Close article brief"
                className="p-2 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {activeArticle.fullBrief.map((paragraph, idx) => (
                <p key={idx} className="text-sm text-slate-300 leading-relaxed">
                  {paragraph}
                </p>
              ))}

              <div className="pt-4 border-t border-slate-800 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-300">
                  Linked Exchange Bulk &amp; Block Deals
                </h3>
                <div className="space-y-2.5">
                  {bulkDeals
                    .filter((d) => activeArticle.relatedBulkDealIds.includes(d.id))
                    .map((deal) => {
                      const isHighlighted = deal.id === highlightedDealId;
                      return (
                        <div
                          key={deal.id}
                          className={`p-3.5 bg-[#080D1A] rounded-xl flex items-center justify-between gap-3 text-xs border ${
                            isHighlighted
                              ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                              : 'border-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <DealSideSignal side={deal.side} />
                              <span className="font-semibold text-slate-100">
                                {deal.company} ({deal.ticker})
                              </span>
                            </div>
                            <p className="text-slate-400 mt-1 truncate">
                              {deal.clientName} · Disclosed {formatDateShort(deal.date)}
                            </p>
                          </div>
                          <div className="text-right shrink-0 font-mono tabular-nums">
                            <p
                              className={`font-semibold ${
                                deal.side === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {formatCr(deal.valueCr)}
                            </p>
                            <p className="text-slate-400">
                              {formatCompactNumber(deal.quantity)} sh @{' '}
                              {formatInr(deal.avgPriceInr)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
