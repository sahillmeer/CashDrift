import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Coffee,
  Filter,
  IndianRupee,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  TrainFront,
} from 'lucide-react';
import { Button, Chip, IconButton, SegmentedControl, Surface, TextField } from '@/components';

export function ControlsShowcase() {
  const [selectedChip, setSelectedChip] = useState<'all' | 'food' | 'transit' | 'shop'>('food');
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [amountInput, setAmountInput] = useState('600');
  const [bellOn, setBellOn] = useState(true);

  return (
    <section className="cd-section" aria-labelledby="sec-controls">
      <div className="cd-section__head">
        <h2 id="sec-controls" className="cd-section__title">Buttons, Chips & Inputs</h2>
        <p className="cd-section__desc">
          Interactive states with M3 Expressive press feedback, 44px minimum touch targets, and clear focus rings.
        </p>
      </div>

      <Surface level="lowest" bordered radius="lg" className="cd-stack">
        <span className="cd-mini-label">Buttons</span>
        <div className="cd-row">
          <Button variant="primary" leadingIcon={<Plus />}>Add Expense</Button>
          <Button variant="secondary" leadingIcon={<Sparkles />}>Review</Button>
          <Button variant="tonal">Save Draft</Button>
          <Button variant="outline" trailingIcon={<ArrowRight />}>Details</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="primary" disabled>Disabled</Button>
        </div>

        <span className="cd-mini-label">Icon Buttons</span>
        <div className="cd-row">
          <IconButton label="Quick add" icon={<Plus />} variant="filled" />
          <IconButton
            label="Toggle alerts concept"
            icon={<Bell />}
            variant="tonal"
            selected={bellOn}
            onClick={() => setBellOn((v) => !v)}
          />
          <IconButton label="Filter" icon={<Filter />} variant="outlined" />
          <IconButton label="Search" icon={<Search />} variant="standard" />
          <IconButton label="Disabled action" icon={<Plus />} variant="tonal" disabled />
        </div>

        <span className="cd-mini-label">Expressive Chips</span>
        <div className="cd-row">
          <Chip selected={selectedChip === 'all'} onClick={() => setSelectedChip('all')} tone="neutral">
            All
          </Chip>
          <Chip
            selected={selectedChip === 'food'}
            onClick={() => setSelectedChip('food')}
            tone="primary"
            leadingIcon={<Coffee />}
          >
            Food
          </Chip>
          <Chip
            selected={selectedChip === 'transit'}
            onClick={() => setSelectedChip('transit')}
            tone="secondary"
            leadingIcon={<TrainFront />}
          >
            Transit
          </Chip>
          <Chip
            selected={selectedChip === 'shop'}
            onClick={() => setSelectedChip('shop')}
            tone="tertiary"
            leadingIcon={<ShoppingBag />}
          >
            Shopping
          </Chip>
          <Chip disabled>Locked</Chip>
        </div>

        <span className="cd-mini-label">Segmented Control</span>
        <SegmentedControl
          ariaLabel="Time range preview"
          value={period}
          onChange={setPeriod}
          fullWidth
          options={[
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
            { value: 'year', label: 'Year' },
          ]}
        />

        <span className="cd-mini-label">Input Fields</span>
        <div className="cd-stack">
          <TextField
            label="Amount (live Time-Cost preview concept)"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            inputMode="decimal"
            leading={<IndianRupee />}
            helperText="Sample rate: ₹200/hr · preview only, no real ledger."
          />
          <TextField
            label="Merchant or note"
            placeholder="e.g. Third Wave Coffee"
            errorText="Example validation message for required label"
          />
          <TextField label="Read-only synced source" value="Local device only" disabled />
        </div>
      </Surface>
    </section>
  );
}
