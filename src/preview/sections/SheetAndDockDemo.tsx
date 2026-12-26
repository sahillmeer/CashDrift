import { useState } from 'react';
import {
  Activity,
  BarChart3,
  Home,
  IndianRupee,
  PanelBottomOpen,
  Target,
  User,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  NavigationDock,
  Surface,
  TextField,
  ValueScoreChips,
  type DockItem,
  type ValueScore,
} from '@/components';

const DOCK_ITEMS: DockItem<'home' | 'activity' | 'goals' | 'insights' | 'you'>[] = [
  { id: 'home', label: 'Home', icon: <Home /> },
  { id: 'activity', label: 'Activity', icon: <Activity /> },
  { id: 'goals', label: 'Goals', icon: <Target /> },
  { id: 'insights', label: 'Insights', icon: <BarChart3 /> },
  { id: 'you', label: 'You', icon: <User /> },
];

export function SheetAndDockDemo() {
  const [activeTab, setActiveTab] = useState<'home' | 'activity' | 'goals' | 'insights' | 'you'>('home');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draftScore, setDraftScore] = useState<ValueScore | null>('worth');

  return (
    <section className="cd-section" aria-labelledby="sec-shell">
      <div className="cd-section__head">
        <h2 id="sec-shell" className="cd-section__title">Bottom Sheet & Navigation Dock</h2>
        <p className="cd-section__desc">
          Structural foundations for the five primary destinations and future Quick Add sheet.
        </p>
      </div>

      <Surface level="lowest" bordered radius="lg" className="cd-stack">
        <Button
          variant="primary"
          leadingIcon={<PanelBottomOpen />}
          onClick={() => setSheetOpen(true)}
          fullWidth
        >
          Open Quick Add Sheet Concept
        </Button>

        <span className="cd-mini-label">Inline Navigation Dock Concept</span>
        <NavigationDock
          inline
          items={DOCK_ITEMS}
          activeId={activeTab}
          onSelect={setActiveTab}
          onQuickAdd={() => setSheetOpen(true)}
        />
        <p style={{ fontSize: 'var(--text-label-md)', color: 'var(--ink-muted)' }}>
          Active preview tab: <strong>{activeTab}</strong> (visual state only — screens not built in Phase 1).
        </p>
      </Surface>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Quick Add Concept"
        subtitle="Visual sheet foundation — nothing is saved or stored."
        footer={
          <>
            <Button variant="outline" onClick={() => setSheetOpen(false)} fullWidth>
              Close
            </Button>
            <Button variant="primary" onClick={() => setSheetOpen(false)} fullWidth>
              Done
            </Button>
          </>
        }
      >
        <TextField
          label="Expense amount"
          defaultValue="600"
          inputMode="decimal"
          leading={<IndianRupee />}
          helperText="Sample Time-Cost: ≈ 3 hours of work"
        />
        <TextField label="Description" placeholder="Coffee, metro, books..." />
        <div className="cd-stack" style={{ gap: '0.5rem' }}>
          <span className="cd-mini-label">Value Score (optional)</span>
          <ValueScoreChips value={draftScore} onChange={setDraftScore} />
        </div>
      </BottomSheet>
    </section>
  );
}
