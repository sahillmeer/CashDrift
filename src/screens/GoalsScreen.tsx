import { useEffect, useMemo, useState } from "react";
import { Check, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import {
  GOAL_ICON_OPTIONS,
  MOCK_GOALS,
  MOCK_TODAY_ISO,
  formatINR,
  goalCompleted,
  goalPct,
  goalSaved,
  makeContribution,
  type GoalItem,
  type GoalViz,
} from "../data/mock";
import { textVariant, type CategoryKey } from "../theme/themes";
import { useTheme } from "../theme/ThemeProvider";
import { BottomSheet } from "../ui/BottomSheet";

const COLOR_OPTIONS: { key: CategoryKey; label: string }[] = [
  { key: "home", label: "Violet" },
  { key: "leisure", label: "Teal" },
  { key: "food", label: "Amber" },
  { key: "transport", label: "Azure" },
  { key: "shopping", label: "Rose" },
  { key: "income", label: "Mint" },
];

const VIZ_OPTIONS: { id: GoalViz; label: string }[] = [
  { id: "segments", label: "Segments" },
  { id: "bar", label: "Gradient bar" },
  { id: "ring", label: "Ring" },
  { id: "dots", label: "Milestone dots" },
];

const MILESTONES = [25, 50, 75, 100] as const;

function fmtDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/* ── Progress visualisations (one per style) ────────────────────────── */
function GoalVizView({ goal, color, large = false }: { goal: GoalItem; color: string; large?: boolean }) {
  const pct = goalPct(goal);
  const filled = Math.round(pct / 10);

  if (goal.viz === "ring") {
    const r = large ? 54 : 30;
    const c = 2 * Math.PI * r;
    const size = large ? 132 : 72;
    return (
      <div className="viz-ring-wrap" style={{ width: size, height: size }} aria-hidden="true">
        <svg viewBox={`0 0 ${size} ${size}`} className="viz-ring">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-container)" strokeWidth={large ? 12 : 8} />
          <circle
            cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke={color} strokeWidth={large ? 12 : 8} strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * c} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="viz-ring-progress"
          />
        </svg>
        <span className="viz-ring-pct" style={{ color }}>{pct}%</span>
      </div>
    );
  }

  if (goal.viz === "dots") {
    return (
      <div className="viz-dots" aria-hidden="true">
        <span className="viz-dots-track" />
        <span className="viz-dots-fill" style={{ width: `${pct}%`, background: color }} />
        {MILESTONES.map((m) => (
          <span
            key={m}
            className={`viz-dot${pct >= m ? " is-hit" : ""}`}
            style={{ left: `${m}%`, ...(pct >= m ? { background: color, borderColor: color } : {}) }}
          >
            {pct >= m ? <Check size={12} /> : null}
          </span>
        ))}
      </div>
    );
  }

  if (goal.viz === "bar") {
    return (
      <div className="bar bar-goal" aria-hidden="true">
        <span
          className="bar-fill bar-fill-goal"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}, var(--accent-amber))` }}
        />
      </div>
    );
  }

  return (
    <div className="segments segments-goal" aria-hidden="true">
      {Array.from({ length: 10 }).map((_, i) => (
        <span key={i} className={i < filled ? "seg seg-on-goal" : "seg"} style={i < filled ? { background: color } : undefined} />
      ))}
    </div>
  );
}

/* ── Goal card ──────────────────────────────────────────────────────── */
function GoalCard({ goal, onOpen }: { goal: GoalItem; onOpen: () => void }) {
  const { theme, prefs } = useTheme();
  const color = theme.categories[goal.colorKey];
  const saved = goalSaved(goal);
  const pct = goalPct(goal);
  const completed = goalCompleted(goal);
  const Icon = goal.icon;
  const remaining = Math.max(goal.targetAmount - saved, 0);

  return (
    <button
      type="button"
      className={`goal-card${completed ? " is-completed" : ""} goal-card--${goal.viz}`}
      onClick={onOpen}
      aria-label={`${goal.name}, ${pct} percent complete`}
    >
      <span className="goal-card-icon" style={{ background: color }}>
        {completed ? <Trophy size={22} /> : <Icon size={22} />}
      </span>
      <span className="goal-card-body">
        <span className="goal-card-head">
          <strong>{goal.name}</strong>
          {completed ? (
            <span className="goal-done-chip"><Check size={12} /> Completed</span>
          ) : goal.targetDate ? (
            <span className="goal-date-chip">{fmtDate(goal.targetDate)}</span>
          ) : null}
        </span>
        <span className="goal-amounts">
          <strong>{formatINR(saved)}</strong>
          <small>of {formatINR(goal.targetAmount)}{completed ? "" : ` · ${formatINR(remaining)} to go`}</small>
        </span>
        <span className="goal-viz-row">
          <GoalVizView goal={goal} color={color} />
          {goal.viz !== "ring" && (
            <span className="goal-pct" style={{ color: textVariant(color, theme.modes[prefs.mode].surface) }}>{pct}%</span>
          )}
        </span>
      </span>
    </button>
  );
}

/* ── Create / edit goal form ────────────────────────────────────────── */
function GoalFormSheet({
  mode,
  initial,
  onClose,
  onCreate,
  onSave,
}: {
  mode: "create" | "edit";
  initial?: GoalItem;
  onClose: () => void;
  onCreate: (goal: GoalItem) => void;
  onSave: (goal: GoalItem) => void;
}) {
  const { theme } = useTheme();
  const [name, setName] = useState(initial?.name ?? "");
  const [targetStr, setTargetStr] = useState(initial ? String(initial.targetAmount) : "");
  const [dateStr, setDateStr] = useState(initial?.targetDate ?? "");
  const [iconIdx, setIconIdx] = useState(() =>
    initial ? Math.max(0, GOAL_ICON_OPTIONS.findIndex((o) => o.icon === initial.icon)) : 0,
  );
  const [colorKey, setColorKey] = useState<CategoryKey>(initial?.colorKey ?? "home");
  const [viz, setViz] = useState<GoalViz>(initial?.viz ?? "bar");

  const targetValue = parseInt(targetStr.replace(/[^0-9]/g, ""), 10);
  const valid = name.trim().length > 0 && Number.isFinite(targetValue) && targetValue > 0;

  const handleSubmit = () => {
    if (!valid) return;
    const goal: GoalItem = {
      id: initial?.id ?? `g-${Date.now()}`,
      contributions: initial?.contributions ?? [],
      name: name.trim(),
      targetAmount: targetValue,
      targetDate: dateStr || undefined,
      icon: GOAL_ICON_OPTIONS[iconIdx].icon,
      colorKey,
      viz,
    };
    if (mode === "create") onCreate(goal);
    else onSave(goal);
  };

  return (
    <BottomSheet open onClose={onClose} label={mode === "create" ? "Create goal" : "Edit goal"}>
      <h2 className="sheet-title">{mode === "create" ? "New goal" : "Edit goal"}</h2>
      <div className="edit-form">
        <label className="field">
          <span>Goal name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Europe trip" />
        </label>
        <label className="field">
          <span>Target amount (₹)</span>
          <input value={targetStr} onChange={(e) => setTargetStr(e.target.value)} inputMode="numeric" placeholder="100000" />
        </label>
        <label className="field">
          <span>Target date (optional)</span>
          <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
        </label>
        <div className="field">
          <span>Icon</span>
          <div className="icon-picker">
            {GOAL_ICON_OPTIONS.map((opt, i) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.label}
                  type="button"
                  className={`icon-pick${iconIdx === i ? " is-active" : ""}`}
                  aria-label={opt.label}
                  aria-pressed={iconIdx === i}
                  onClick={() => setIconIdx(i)}
                >
                  <Icon size={20} />
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          <span>Colour</span>
          <div className="color-picker">
            {COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`color-pick${colorKey === opt.key ? " is-active" : ""}`}
                aria-label={opt.label}
                aria-pressed={colorKey === opt.key}
                onClick={() => setColorKey(opt.key)}
                style={{ background: theme.categories[opt.key] }}
              >
                {colorKey === opt.key && <Check size={16} />}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Progress style</span>
          <div className="chip-wrap">
            {VIZ_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip${viz === opt.id ? " is-active" : ""}`}
                aria-pressed={viz === opt.id}
                onClick={() => setViz(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sheet-actions">
          <button type="button" className="m3-btn m3-btn-tonal" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="m3-btn m3-btn-filled" disabled={!valid} onClick={handleSubmit}>
            {mode === "create" ? "Create goal" : "Save changes"}
          </button>
        </div>
        <p className="edit-note">Prototype only — goals live in memory and are not saved.</p>
      </div>
    </BottomSheet>
  );
}

/* ── Goal detail sheet ──────────────────────────────────────────────── */
function GoalDetailSheet({
  goal,
  onClose,
  onContribute,
  onMarkComplete,
  onEdit,
  onDelete,
}: {
  goal: GoalItem;
  onClose: () => void;
  onContribute: (goalId: string, amount: number, note: string) => void;
  onMarkComplete: (goalId: string) => void;
  onEdit: () => void;
  onDelete: (goalId: string) => void;
}) {
  const { theme, prefs } = useTheme();
  const color = theme.categories[goal.colorKey];
  const saved = goalSaved(goal);
  const pct = goalPct(goal);
  const completed = goalCompleted(goal);
  const remaining = Math.max(goal.targetAmount - saved, 0);
  const Icon = goal.icon;

  const [adding, setAdding] = useState(false);
  const [amountStr, setAmountStr] = useState("");
  const [noteStr, setNoteStr] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setAdding(false);
    setAmountStr("");
    setNoteStr("");
    setConfirmingDelete(false);
  }, [goal.id]);

  const amountValue = parseInt(amountStr.replace(/[^0-9]/g, ""), 10);
  const amountValid = Number.isFinite(amountValue) && amountValue > 0;

  const history = [...goal.contributions].sort((a, b) => b.dateISO.localeCompare(a.dateISO));

  return (
    <BottomSheet open onClose={onClose} label={`Goal details: ${goal.name}`}>
      <div className="detail-head">
        <span className="detail-icon" style={{ background: `${color}22`, color }}>
          <Icon size={26} />
        </span>
        <h2 className="detail-name">{goal.name}</h2>
        {completed && (
          <span className="goal-done-chip detail-done-chip"><Trophy size={13} /> Completed</span>
        )}
      </div>

      <div className="goal-hero-viz">
        <GoalVizView goal={goal} color={color} large />
        <div className="goal-hero-amounts">
          <p className="goal-hero-saved" style={{ color: textVariant(color, theme.modes[prefs.mode].surfaceLow, 3) }}>{formatINR(saved)}</p>
          <p className="goal-hero-target">of {formatINR(goal.targetAmount)} target</p>
          <p className="goal-hero-remaining">
            {completed ? "Fully funded — beautifully done." : `${formatINR(remaining)} to go`}
          </p>
          {goal.targetDate && <p className="goal-hero-date">By {fmtDate(goal.targetDate)}</p>}
        </div>
      </div>

      {/* Milestones */}
      <div className="milestones" aria-label="Milestones">
        <span className="milestones-track" />
        <span className="milestones-fill" style={{ width: `${pct}%`, background: color }} />
        {MILESTONES.map((m) => (
          <span key={m} className="milestone" style={{ left: `${m}%` }}>
            <span
              className={`milestone-node${pct >= m ? " is-hit" : ""}`}
              style={pct >= m ? { background: color, borderColor: color } : undefined}
            >
              {pct >= m ? <Check size={13} /> : null}
            </span>
            <span className="milestone-label">{m === 100 ? "Done" : `${m}%`}</span>
          </span>
        ))}
      </div>

      {/* Contribution history */}
      <h3 className="detail-section-title">Contributions</h3>
      {history.length === 0 ? (
        <p className="goal-empty-note">No contributions yet — the first step is the hardest and the most rewarding.</p>
      ) : (
        <ul className="contrib-list">
          {history.map((c) => (
            <li key={c.id} className="contrib-row">
              <span className="contrib-main">
                <strong>{c.note || "Contribution"}</strong>
                <small>{fmtDate(c.dateISO)}</small>
              </span>
              <span className="contrib-amount" style={{ color: textVariant(color, theme.modes[prefs.mode].surface) }}>+{formatINR(c.amount)}</span>
            </li>
          ))}
        </ul>
      )}

      {adding && !completed && (
        <div className="contrib-form">
          <label className="field">
            <span>Amount (₹)</span>
            <input value={amountStr} onChange={(e) => setAmountStr(e.target.value)} inputMode="numeric" placeholder="5000" autoFocus />
          </label>
          <label className="field">
            <span>Note (optional)</span>
            <input value={noteStr} onChange={(e) => setNoteStr(e.target.value)} placeholder="e.g. Monthly saving" />
          </label>
        </div>
      )}

      {confirmingDelete ? (
        <div className="delete-confirm">
          <p>Delete “{goal.name}” and its contribution history? This cannot be undone.</p>
          <div className="sheet-actions">
            <button type="button" className="m3-btn m3-btn-tonal" onClick={() => setConfirmingDelete(false)}>
              Keep goal
            </button>
            <button type="button" className="m3-btn m3-btn-danger" onClick={() => onDelete(goal.id)}>
              <Trash2 size={17} /> Delete goal
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="detail-sub-actions">
            {!completed && (
              <button type="button" className="m3-btn m3-btn-tonal m3-btn-small" onClick={() => onMarkComplete(goal.id)}>
                <Trophy size={15} /> Mark complete
              </button>
            )}
            <button type="button" className="m3-btn m3-btn-danger-ghost m3-btn-small" onClick={() => setConfirmingDelete(true)}>
              <Trash2 size={15} /> Delete
            </button>
          </div>
          <div className="sheet-actions">
            {adding ? (
              <>
                <button type="button" className="m3-btn m3-btn-tonal" onClick={() => setAdding(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="m3-btn m3-btn-filled"
                  disabled={!amountValid}
                  onClick={() => {
                    onContribute(goal.id, amountValue, noteStr.trim());
                    setAdding(false);
                    setAmountStr("");
                    setNoteStr("");
                  }}
                >
                  Add {amountValid ? formatINR(amountValue) : "contribution"}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="m3-btn m3-btn-tonal" onClick={onEdit}>
                  <Pencil size={16} /> Edit goal
                </button>
                {!completed && (
                  <button type="button" className="m3-btn m3-btn-filled" onClick={() => setAdding(true)}>
                    <Plus size={17} /> Add money
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
    </BottomSheet>
  );
}

/* ── Goals screen ───────────────────────────────────────────────────── */
export function GoalsScreen({ sampleData = false }: { sampleData?: boolean }) {
  const [goals, setGoals] = useState<GoalItem[]>(() => (sampleData ? MOCK_GOALS : []));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<null | { kind: "create" } | { kind: "edit"; goal: GoalItem }>(null);

  const active = goals.filter((g) => !goalCompleted(g));
  const completed = goals.filter(goalCompleted);

  const totals = useMemo(() => {
    const saved = goals.reduce((s, g) => s + goalSaved(g), 0);
    const target = goals.reduce((s, g) => s + g.targetAmount, 0);
    return { saved, target, pct: target > 0 ? Math.round((saved / target) * 100) : 0 };
  }, [goals]);

  const selected = goals.find((g) => g.id === selectedId) ?? null;

  const handleContribute = (goalId: string, amount: number, note: string) => {
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? { ...g, contributions: [...g.contributions, makeContribution(amount, MOCK_TODAY_ISO, note)] }
          : g,
      ),
    );
  };

  const handleMarkComplete = (goalId: string) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const remaining = Math.max(g.targetAmount - goalSaved(g), 0);
        return remaining > 0
          ? { ...g, contributions: [...g.contributions, makeContribution(remaining, MOCK_TODAY_ISO, "Goal marked complete")] }
          : g;
      }),
    );
  };

  const handleDelete = (goalId: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
    setSelectedId(null);
  };

  const handleCreate = (goal: GoalItem) => {
    setGoals((prev) => [...prev, goal]);
    setFormMode(null);
  };

  const handleSave = (updated: GoalItem) => {
    setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    setFormMode(null);
  };

  return (
    <div className="screen goals-screen">
      {/* ── Header ─────────────────────────────────── */}
      <header className="goals-hero rise">
        <div className="goals-hero-blob" aria-hidden="true" />
        <div className="goals-hero-top">
          <div>
            <p className="eyebrow eyebrow-on-dark">Your ambitions</p>
            <h1>Goals</h1>
          </div>
          <button type="button" className="goals-add-btn" onClick={() => setFormMode({ kind: "create" })}>
            <Plus size={17} /> New goal
          </button>
        </div>
        <p className="goals-hero-line">Drifting toward what matters.</p>
        <div className="activity-summary goals-summary">
          <div className="activity-stat">
            <span className="activity-stat-label">Saved</span>
            <strong>{formatINR(totals.saved)}</strong>
          </div>
          <div className="activity-stat">
            <span className="activity-stat-label">Combined</span>
            <strong>{totals.pct}%</strong>
          </div>
          <div className="activity-stat">
            <span className="activity-stat-label">Goals</span>
            <strong>{active.length} active · {completed.length} done</strong>
          </div>
        </div>
        <div className="goals-combined-bar" aria-hidden="true">
          <span style={{ width: `${Math.min(totals.pct, 100)}%` }} />
        </div>
      </header>

      {/* ── Active goals ───────────────────────────── */}
      <div className="goal-list">
        {active.map((goal, i) => (
          <div key={goal.id} className="rise" style={{ animationDelay: `${80 + i * 70}ms` }}>
            <GoalCard goal={goal} onOpen={() => setSelectedId(goal.id)} />
          </div>
        ))}
      </div>

      <button type="button" className="goal-add-card rise" style={{ animationDelay: "360ms" }} onClick={() => setFormMode({ kind: "create" })}>
        <span className="goal-add-icon"><Plus size={20} /></span>
        <span>
          <strong>Add a goal</strong>
          <small>Travel, home, gadgets — anything worth drifting toward</small>
        </span>
      </button>

      {/* ── Completed ──────────────────────────────── */}
      {completed.length > 0 && (
        <>
          <div className="section-head rise" style={{ animationDelay: "420ms" }}>
            <h2>Completed ambitions</h2>
            <span className="section-link">{completed.length} achieved</span>
          </div>
          <div className="goal-list">
            {completed.map((goal, i) => (
              <div key={goal.id} className="rise" style={{ animationDelay: `${440 + i * 70}ms` }}>
                <GoalCard goal={goal} onOpen={() => setSelectedId(goal.id)} />
              </div>
            ))}
          </div>
        </>
      )}

      {selected && (
        <GoalDetailSheet
          goal={selected}
          onClose={() => setSelectedId(null)}
          onContribute={handleContribute}
          onMarkComplete={handleMarkComplete}
          onEdit={() => setFormMode({ kind: "edit", goal: selected })}
          onDelete={handleDelete}
        />
      )}

      {formMode?.kind === "create" && (
        <GoalFormSheet mode="create" onClose={() => setFormMode(null)} onCreate={handleCreate} onSave={handleSave} />
      )}
      {formMode?.kind === "edit" && (
        <GoalFormSheet
          key={formMode.goal.id}
          mode="edit"
          initial={formMode.goal}
          onClose={() => setFormMode(null)}
          onCreate={handleCreate}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
