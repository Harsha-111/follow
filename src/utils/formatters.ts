import { MarketTransaction, TrackedEntity } from '../types/market';

export function formatInr(amount: number, decimals = 0): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatCr(crValue: number): string {
  if (crValue >= 1000) {
    return `₹${new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 0,
    }).format(crValue)} Cr`;
  }
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(crValue)} Cr`;
}

export function formatCompactNumber(num: number): string {
  return new Intl.NumberFormat('en-IN').format(num);
}

export function formatDateShort(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function exportTransactionsCsv(
  transactions: MarketTransaction[],
  entityMap: Record<string, TrackedEntity>
): void {
  const headers = [
    'Filing Date',
    'Investor / Fund',
    'Category',
    'Company',
    'Ticker',
    'Exchange',
    'Sector',
    'Action',
    'Previous (%)',
    'New (%)',
    'Metric Type',
    'Est. Value (INR Cr)',
    'Avg Price (INR)',
    'Filing Source',
  ];

  const rows = transactions.map((tx) => {
    const entity = entityMap[tx.entityId];
    return [
      tx.filingDate,
      entity?.name ?? tx.entityId,
      entity?.kind === 'mutual_fund'
        ? 'Mutual Fund'
        : entity?.kind === 'politician'
          ? 'Politician / Public Office'
          : 'Celebrity Investor',
      tx.company,
      tx.ticker,
      tx.exchange,
      tx.sector,
      tx.action,
      tx.prevWeightOrStakePct.toFixed(2),
      tx.newWeightOrStakePct.toFixed(2),
      tx.isStakePct ? 'Company Stake %' : 'Portfolio Weight %',
      tx.estValueCr.toFixed(2),
      tx.avgPriceInr.toFixed(2),
      tx.filingSource,
    ];
  });

  const escapeCell = (cell: string) => `"${cell.replace(/"/g, '""')}"`;
  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCell(String(cell))).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `follow-indian-market-filings-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
