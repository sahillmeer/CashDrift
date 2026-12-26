import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Chip, IconButton, Surface, TextField, TransactionRow } from '@/components';
import { formatFriendlyDate, formatMonthHeading, toTransactionRowItem } from '@/data/formatters';
import type { DefaultActivityFilter } from '@/customization/model';
import type { TransactionRecord } from '@/finance/models';
import { TransactionDetailSheet } from '@/shell/TransactionDetailSheet';
import { useFinance } from '@/state/FinanceContext';
import { useTheme } from '@/theme/ThemeContext';

const FILTER_OPTIONS: {
  id: DefaultActivityFilter;
  label: string;
  tone: 'neutral' | 'secondary' | 'tertiary' | 'primary';
}[] = [
  { id: 'all', label: 'All', tone: 'neutral' },
  { id: 'worth', label: 'Worth It', tone: 'secondary' },
  { id: 'neutral', label: 'Neutral', tone: 'primary' },
  { id: 'regret', label: 'Regret', tone: 'tertiary' },
  { id: 'income', label: 'Income', tone: 'secondary' },
];

export function ActivityScreen() {
  const { customization } = useTheme();
  const { profile, categories, safeToSpend, todayDate, transactions } = useFinance();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DefaultActivityFilter>(customization.defaultActivityFilter);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  // Sync when user changes default filter in Customization Studio
  useEffect(() => {
    setFilter(customization.defaultActivityFilter);
  }, [customization.defaultActivityFilter]);

  const selectedTx: TransactionRecord | null =
    transactions.find((t) => t.id === selectedTxId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter === 'income' && tx.type !== 'income') return false;
      if (filter === 'worth' && tx.valueScore !== 'worth') return false;
      if (filter === 'neutral' && tx.valueScore !== 'neutral') return false;
      if (filter === 'regret' && tx.valueScore !== 'regret') return false;
      if (!q) return true;
      return (
        tx.merchant.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [transactions, query, filter]);

  const groups = useMemo(() => {
    const map = new Map<string, TransactionRecord[]>();
    for (const tx of filtered) {
      const list = map.get(tx.date) ?? [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateKey, items]) => ({
        dateKey,
        label: formatFriendlyDate(dateKey, todayDate, profile.dateFormat ?? 'd-mmm'),
        items,
      }));
  }, [filtered, todayDate, profile.dateFormat]);

  return (
    <div className="cd-screen-pane">
      <header className="cd-screen-header">
        <div className="cd-screen-title-group">
          <h1 className="cd-screen-title">Activity</h1>
          <span className="cd-screen-subtitle tabular-nums">
            {formatMonthHeading(safeToSpend.yearMonth)} · {filtered.length}{' '}
            {filtered.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>
        <span className="cd-preview-pill">Local</span>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <TextField
          label="Search transactions"
          placeholder="Merchant, category, or method"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leading={<Search />}
          trailing={
            query ? (
              <IconButton
                label="Clear search"
                icon={<X />}
                variant="standard"
                size="sm"
                onClick={() => setQuery('')}
              />
            ) : (
              <SlidersHorizontal aria-hidden="true" />
            )
          }
        />

        <div className="cd-chip-scroll" role="group" aria-label="Filter transactions">
          {FILTER_OPTIONS.map((opt) => (
            <Chip
              key={opt.id}
              tone={opt.tone}
              selected={filter === opt.id}
              onClick={() => setFilter(opt.id)}
            >
              {opt.label}
            </Chip>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <Surface level="low" radius="lg" className="cd-empty-inline">
          <strong style={{ color: 'var(--ink-primary)' }}>No matching entries</strong>
          <span style={{ fontSize: 'var(--text-body-sm)' }}>
            {transactions.length === 0
              ? 'Tap + to add your first expense or income.'
              : 'Try clearing your search or choosing another filter chip.'}
          </span>
        </Surface>
      ) : (
        groups.map((group) => (
          <section key={group.dateKey} className="cd-date-group" aria-label={group.label}>
            <div className="cd-date-head">
              <span className="cd-date-label">{group.label}</span>
              <span className="cd-date-count tabular-nums">
                {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            <Surface level="lowest" bordered radius="lg" padded={false}>
              <div className="cd-tx-list">
                {group.items.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    tx={toTransactionRowItem(tx, profile, safeToSpend.totalDays, todayDate, categories)}
                    onSelect={() => setSelectedTxId(tx.id)}
                  />
                ))}
              </div>
            </Surface>
          </section>
        ))
      )}

      <TransactionDetailSheet transaction={selectedTx} onClose={() => setSelectedTxId(null)} />
    </div>
  );
}
