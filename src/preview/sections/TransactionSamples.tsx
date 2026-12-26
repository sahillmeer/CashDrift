import { Surface, TransactionRow, categoryToIcon } from '@/components';
import { SAMPLE_TRANSACTIONS } from '@/data/sampleData';

export function TransactionSamples() {
  return (
    <section className="cd-section" aria-labelledby="sec-tx">
      <div className="cd-section__head">
        <h2 id="sec-tx" className="cd-section__title">Transaction Rows & Time-Cost</h2>
        <p className="cd-section__desc">
          Static INR sample rows pairing merchant context, Time-Cost labels, and accessible Value Score badges.
        </p>
      </div>

      <Surface level="lowest" bordered radius="lg" padded={false}>
        <div className="cd-tx-list">
          {SAMPLE_TRANSACTIONS.slice(0, 4).map((tx) => {
            const { iconKey, iconTone } = categoryToIcon(tx.category, tx.sign === '+', tx.merchant);
            return (
              <TransactionRow
                key={tx.id}
                tx={{
                  id: tx.id,
                  merchant: tx.merchant,
                  meta: tx.meta,
                  amount: tx.amount,
                  sign: tx.sign,
                  timeCost: tx.timeCost,
                  score: tx.score,
                  iconKey,
                  iconTone,
                }}
              />
            );
          })}
        </div>
      </Surface>
    </section>
  );
}
