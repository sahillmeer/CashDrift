import { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { Amount, BottomSheet, Button, Surface, ValueScoreChips } from '@/components';
import { calculateTimeCost } from '@/finance/calculations';
import type { TransactionRecord, ValueScore } from '@/finance/models';
import { formatPaise } from '@/finance/money';
import { useFinance } from '@/state/FinanceContext';

export interface WeeklyReviewSheetProps {
  open: boolean;
  onClose: () => void;
  untaggedExpenses: TransactionRecord[];
}

export function WeeklyReviewSheet({ open, onClose, untaggedExpenses }: WeeklyReviewSheetProps) {
  const { profile, safeToSpend, updateTransactionScore } = useFinance();
  const [skippedIds, setSkippedIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const remaining = untaggedExpenses.filter((t) => !skippedIds[t.id]);
  const current = remaining[0] ?? null;

  const handleClose = () => {
    setSkippedIds({});
    onClose();
  };

  const handleRate = async (score: ValueScore | null) => {
    if (!current || !score) return;
    try {
      setBusy(true);
      await updateTransactionScore(current.id, score);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title="Weekly Value Review"
      subtitle={
        current
          ? `${remaining.length} untagged ${remaining.length === 1 ? 'expense' : 'expenses'} left to review`
          : 'All caught up'
      }
      footer={
        current ? (
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setSkippedIds((prev) => ({ ...prev, [current.id]: true }))}
              fullWidth
            >
              Skip for now
            </Button>
            <Button variant="primary" onClick={handleClose} fullWidth>
              Finish
            </Button>
          </>
        ) : (
          <Button variant="primary" onClick={handleClose} fullWidth>
            Done
          </Button>
        )
      }
    >
      {current ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Surface level="low" bordered radius="xl" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <span style={{ fontSize: 'var(--text-label-md)', color: 'var(--ink-muted)' }}>
              {current.date} · {current.category} · {current.paymentMethod.toUpperCase()}
            </span>
            <strong
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'var(--text-headline-md)',
                color: 'var(--ink-primary)',
              }}
            >
              {current.merchant}
            </strong>
            <Amount
              value={formatPaise(current.amountPaise)}
              sign="−"
              size="lg"
              timeCost={calculateTimeCost(current.amountPaise, profile, safeToSpend.totalDays).fullLabel}
            />
          </Surface>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span className="cd-qa-field-lbl">How did this spend feel?</span>
            <ValueScoreChips value={null} onChange={handleRate} ariaLabel={`Rate ${current.merchant}`} />
          </div>
        </div>
      ) : (
        <div className="cd-empty-inline" style={{ padding: 'var(--space-5) var(--space-2)' }}>
          <CheckCircle2 size={32} aria-hidden="true" style={{ color: 'var(--score-worth)' }} />
          <strong style={{ color: 'var(--ink-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
            <Sparkles size={15} aria-hidden="true" /> Nothing left to tag
          </strong>
          <span style={{ fontSize: 'var(--text-body-sm)' }}>
            Your Value Score share by ₹ spent is updated on Insights.
          </span>
        </div>
      )}
    </BottomSheet>
  );
}
