import {
  ArrowDownLeft,
  BookOpen,
  Briefcase,
  Coffee,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Receipt,
  ShoppingBag,
  Sparkles,
  Tag,
  TrainFront,
  Wallet,
  Wifi,
} from 'lucide-react';
import { Amount } from '../Amount/Amount';
import { ValueScoreBadge } from '../ValueScoreChips/ValueScoreChips';
import type { CategoryAccent, CategoryIconKey } from '@/finance/categories';
import type { ValueScore } from '@/finance/models';
import './TransactionRow.css';

export type TransactionIconKey = CategoryIconKey | 'income' | 'wifi' | 'other';

export interface TransactionRowItem {
  id: string;
  merchant: string;
  meta: string;
  amount: string;
  sign: '+' | '−';
  timeCost: string;
  score: ValueScore | null;
  iconKey: TransactionIconKey;
  iconTone: CategoryAccent;
}

export function categoryToIcon(
  category: string,
  isIncome: boolean,
  merchant = ''
): {
  iconKey: TransactionIconKey;
  iconTone: CategoryAccent;
} {
  if (isIncome) return { iconKey: 'income', iconTone: 'secondary' };
  const lowerMerchant = merchant.toLowerCase();
  if (
    lowerMerchant.includes('broadband') ||
    lowerMerchant.includes('wi-fi') ||
    lowerMerchant.includes('wifi')
  ) {
    return { iconKey: 'wifi', iconTone: 'primary' };
  }
  switch (category) {
    case 'Food':
      return { iconKey: 'food', iconTone: 'secondary' };
    case 'Transit':
      return { iconKey: 'transit', iconTone: 'primary' };
    case 'Bills':
      return { iconKey: 'bills', iconTone: 'primary' };
    case 'Shopping':
      return { iconKey: 'shopping', iconTone: 'tertiary' };
    case 'Education':
      return { iconKey: 'education', iconTone: 'secondary' };
    case 'Health':
      return { iconKey: 'health', iconTone: 'secondary' };
    default:
      return { iconKey: 'tag', iconTone: 'neutral' };
  }
}

export function CategoryIconGlyph({ iconKey }: { iconKey: TransactionIconKey }) {
  switch (iconKey) {
    case 'food':
      return <Coffee aria-hidden="true" />;
    case 'transit':
      return <TrainFront aria-hidden="true" />;
    case 'bills':
      return <Receipt aria-hidden="true" />;
    case 'shopping':
      return <ShoppingBag aria-hidden="true" />;
    case 'education':
      return <BookOpen aria-hidden="true" />;
    case 'health':
      return <HeartPulse aria-hidden="true" />;
    case 'gamepad':
      return <Gamepad2 aria-hidden="true" />;
    case 'home':
      return <Home aria-hidden="true" />;
    case 'gift':
      return <Gift aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase aria-hidden="true" />;
    case 'wallet':
      return <Wallet aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles aria-hidden="true" />;
    case 'wifi':
      return <Wifi aria-hidden="true" />;
    case 'income':
      return <ArrowDownLeft aria-hidden="true" />;
    default:
      return <Tag aria-hidden="true" />;
  }
}

export function TransactionRow({
  tx,
  onSelect,
}: {
  tx: TransactionRowItem;
  onSelect?: () => void;
}) {
  const isIncome = tx.sign === '+';
  const content = (
    <>
      <div className={`cd-tx-icon cd-tx-icon--${tx.iconTone}`} aria-hidden="true">
        <CategoryIconGlyph iconKey={tx.iconKey} />
      </div>
      <div className="cd-tx-body">
        <span className="cd-tx-title">{tx.merchant}</span>
        <div className="cd-tx-sub">
          <span>{tx.meta}</span>
          {tx.score ? <ValueScoreBadge score={tx.score} /> : null}
        </div>
      </div>
      <div className="cd-tx-amount">
        <Amount
          value={tx.amount}
          sign={tx.sign}
          size="sm"
          tone={isIncome ? 'positive' : 'expense'}
          timeCost={tx.timeCost}
        />
      </div>
    </>
  );

  if (onSelect) {
    return (
      <button type="button" className="cd-tx-row cd-tx-row--btn" onClick={onSelect}>
        {content}
      </button>
    );
  }

  return <div className="cd-tx-row">{content}</div>;
}
