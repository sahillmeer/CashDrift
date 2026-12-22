import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Funnel,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { todayISO } from "../db/models";
import {
  CATEGORY_LABELS,
  formatINR,
  formatSignedINR,
  type ActivityTransaction,
} from "../data/mock";
import { useTransactions } from "../hooks/useFinancialData";
import { textVariant, type CategoryKey } from "../theme/themes";
import { useTheme } from "../theme/ThemeProvider";
import { BottomSheet } from "../ui/BottomSheet";
import { TxRow } from "../ui/TxRow";

type Period = "week" | "month" | "year";
type TypeFilter = "all" | "income" | "expense";
type CategoryFilter = "all" | CategoryKey;

const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

const PERIOD_CUTOFF: Record<Period, string> = {
  week: "2026-12-15",
  month: "2026-12-01",
  year: "0000-01-01",
};

const CATEGORY_KEYS: CategoryKey[] = ["food", "shopping", "transport", "home", "leisure", "income"];

function dayLabel(dateISO: string): string {
  const today = todayISO();
  if (dateISO === today) return "Today";
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (dateISO === yesterday.toISOString().slice(0, 10)) return "Yesterday";
  const d = new Date(`${dateISO}T00:00:00Z`);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

function fullDate(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  return d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/* ── Transaction detail sheet (view / edit / delete-confirm) ────────── */
function TxDetailSheet({
  tx,
  onClose,
  onSave,
  onDelete,
}: {
  tx: ActivityTransaction;
  onClose: () => void;
  onSave: (updated: ActivityTransaction) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const { theme, prefs } = useTheme();
  const color = theme.categories[tx.categoryKey];
  const positive = tx.amount >= 0;
  const Icon = tx.icon;

  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draftName, setDraftName] = useState(tx.name);
  const [draftAmount, setDraftAmount] = useState(String(Math.abs(tx.amount)));
  const [draftType, setDraftType] = useState<"in" | "out">(positive ? "in" : "out");
  const [draftCategory, setDraftCategory] = useState<CategoryKey>(tx.categoryKey);

  useEffect(() => {
    setEditing(false);
    setConfirmingDelete(false);
    setDraftName(tx.name);
    setDraftAmount(String(Math.abs(tx.amount)));
    setDraftType(tx.amount >= 0 ? "in" : "out");
    setDraftCategory(tx.categoryKey);
  }, [tx.id, tx.name, tx.amount, tx.categoryKey]);

  const amountValue = parseInt(draftAmount.replace(/[^0-9]/g, ""), 10);
  const amountValid = Number.isFinite(amountValue) && amountValue > 0;

  const handleSave = async () => {
    if (!amountValid) return;
    try {
      await onSave({
        ...tx,
        name: draftName.trim() || tx.name,
        amount: draftType === "in" ? amountValue : -amountValue,
        categoryKey: draftCategory,
      });
      setEditing(false);
    } catch {
      // Stay in edit mode; the screen surfaces the persistence error.
    }
  };

  return (
    <BottomSheet open onClose={onClose} label={`Transaction details: ${tx.name}`}>
      <div className="detail-head">
        <span className="detail-icon" style={{ background: `${color}22`, color }}>
          <Icon size={26} />
        </span>
        <h2 className="detail-name">{editing ? "Edit transaction" : tx.name}</h2>
        {!editing && (
          <p
            className={`detail-amount${positive ? " is-in" : ""}`}
            style={positive ? { color: textVariant(theme.modes[prefs.mode].accentGreen, theme.modes[prefs.mode].surface, 3) } : undefined}
          >
            {formatSignedINR(tx.amount)}
          </p>
        )}
        {!editing && (
          <div className="detail-chips">
            <span className="mini-chip" style={{ color, background: `${color}1f` }}>
              {CATEGORY_LABELS[tx.categoryKey]}
            </span>
            <span className="mini-chip">{positive ? "Income" : "Expense"}</span>
            {tx.recurring && (
              <span className="mini-chip mini-chip-recurring">
                <Repeat size={12} /> Recurring
              </span>
            )}
          </div>
        )}
      </div>

      {!editing ? (
        <>
          <dl className="detail-rows">
            <div><dt>Date</dt><dd>{fullDate(tx.dateISO)}</dd></div>
            <div><dt>Time</dt><dd>{tx.time}</dd></div>
            <div><dt>Category</dt><dd>{CATEGORY_LABELS[tx.categoryKey]}</dd></div>
            <div><dt>Type</dt><dd>{positive ? "Income" : "Expense"}</dd></div>
            <div><dt>Note</dt><dd>{tx.note}</dd></div>
          </dl>

          {confirmingDelete ? (
            <div className="delete-confirm">
              <p>Delete this transaction? This mock-data action cannot be undone.</p>
              <div className="sheet-actions">
                <button type="button" className="m3-btn m3-btn-tonal" onClick={() => setConfirmingDelete(false)}>
                  Cancel
                </button>
                <button type="button" className="m3-btn m3-btn-danger" onClick={() => void onDelete(tx.id)}>
                  <Trash2 size={17} /> Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="sheet-actions">
              <button type="button" className="m3-btn m3-btn-danger-ghost" onClick={() => setConfirmingDelete(true)}>
                <Trash2 size={17} /> Delete
              </button>
              <button type="button" className="m3-btn m3-btn-filled" onClick={() => setEditing(true)}>
                <Pencil size={17} /> Edit
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="edit-form">
          <label className="field">
            <span>Name</span>
            <input value={draftName} onChange={(e) => setDraftName(e.target.value)} />
          </label>
          <label className="field">
            <span>Amount (₹)</span>
            <input
              value={draftAmount}
              onChange={(e) => setDraftAmount(e.target.value)}
              inputMode="numeric"
            />
          </label>
          <div className="field">
            <span>Type</span>
            <div className="seg-control">
              <button type="button" className={draftType === "in" ? "is-active" : ""} onClick={() => setDraftType("in")}>
                <ArrowDownLeft size={15} /> Income
              </button>
              <button type="button" className={draftType === "out" ? "is-active" : ""} onClick={() => setDraftType("out")}>
                <ArrowUpRight size={15} /> Expense
              </button>
            </div>
          </div>
          <div className="field">
            <span>Category</span>
            <div className="chip-wrap">
              {CATEGORY_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`chip${draftCategory === key ? " is-active" : ""}`}
                  onClick={() => setDraftCategory(key)}
                >
                  <span className="legend-dot" style={{ background: theme.categories[key] }} />
                  {CATEGORY_LABELS[key]}
                </button>
              ))}
            </div>
          </div>
          <div className="sheet-actions">
            <button type="button" className="m3-btn m3-btn-tonal" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="button" className="m3-btn m3-btn-filled" disabled={!amountValid} onClick={handleSave}>
              Save changes
            </button>
          </div>
          <p className="edit-note">Prototype only — edits live in memory and are not saved.</p>
        </div>
      )}
    </BottomSheet>
  );
}

/* ── Add transaction sheet ──────────────────────────────────────────── */
function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function AddTransactionSheet({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (input: {
    name: string;
    amount: number;
    categoryKey: CategoryKey;
    dateISO: string;
    time?: string;
    note?: string;
  }) => Promise<void>;
}) {
  const { theme } = useTheme();
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amountStr, setAmountStr] = useState("");
  const [categoryKey, setCategoryKey] = useState<CategoryKey>("food");
  const [dateStr, setDateStr] = useState(todayISO());
  const [timeStr, setTimeStr] = useState(nowHHMM());
  const [noteStr, setNoteStr] = useState("");

  const amountValue = parseFloat(amountStr.replace(/[^0-9.]/g, ""));
  const amountValid = Number.isFinite(amountValue) && amountValue > 0;
  const valid = amountValid && dateStr.length === 10;

  const handleSubmit = async () => {
    if (!valid) return;
    try {
      await onCreate({
        // No title field in this flow: the note (or category) names the record.
        name: noteStr.trim() || CATEGORY_LABELS[categoryKey],
        amount: type === "income" ? amountValue : -amountValue,
        categoryKey,
        dateISO: dateStr,
        time: timeStr || undefined,
        note: noteStr.trim(),
      });
      onClose();
    } catch {
      // Stay in the sheet; the screen surfaces the persistence error.
    }
  };

  return (
    <BottomSheet open onClose={onClose} label="Add transaction">
      <h2 className="sheet-title">Add transaction</h2>
      <div className="edit-form">
        <div className="field">
          <span>Type</span>
          <div className="seg-control">
            <button type="button" className={type === "income" ? "is-active" : ""} onClick={() => setType("income")}>
              <ArrowDownLeft size={15} /> Income
            </button>
            <button type="button" className={type === "expense" ? "is-active" : ""} onClick={() => setType("expense")}>
              <ArrowUpRight size={15} /> Expense
            </button>
          </div>
        </div>
        <label className="field">
          <span>Amount (₹)</span>
          <input
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            autoFocus
          />
        </label>
        <div className="field">
          <span>Category</span>
          <div className="chip-wrap">
            {CATEGORY_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className={`chip${categoryKey === key ? " is-active" : ""}`}
                aria-pressed={categoryKey === key}
                onClick={() => setCategoryKey(key)}
              >
                <span className="legend-dot" style={{ background: theme.categories[key] }} />
                {CATEGORY_LABELS[key]}
              </button>
            ))}
          </div>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Date</span>
            <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
          </label>
          <label className="field">
            <span>Time (optional)</span>
            <input type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Note (optional)</span>
          <input
            value={noteStr}
            onChange={(e) => setNoteStr(e.target.value)}
            placeholder="What was this for?"
          />
        </label>
        <div className="sheet-actions">
          <button type="button" className="m3-btn m3-btn-tonal" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="m3-btn m3-btn-filled" disabled={!valid} onClick={() => void handleSubmit()}>
            <Plus size={17} /> Add transaction
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ── Activity screen ────────────────────────────────────────────────── */
export function ActivityScreen({ sampleData = false, ready = true }: { sampleData?: boolean; ready?: boolean }) {
  const { theme, prefs } = useTheme();
  // Persistent records from IndexedDB, scoped to exactly one source:
  // sample rows when sample mode is on, personal rows when it's off.
  const { items, loading, error, reload, updateTransaction, removeTransaction, createTransaction } = useTransactions(
    sampleData ? "sample" : "personal",
    ready,
  );
  const [showAdd, setShowAdd] = useState(false);
  const [period, setPeriod] = useState<Period>("month");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [catFilter, setCatFilter] = useState<CategoryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const cutoff = PERIOD_CUTOFF[period];
    const q = query.trim().toLowerCase();
    return items.filter((tx) => {
      if (tx.dateISO < cutoff) return false;
      if (typeFilter === "income" && tx.amount < 0) return false;
      if (typeFilter === "expense" && tx.amount >= 0) return false;
      if (catFilter !== "all" && tx.categoryKey !== catFilter) return false;
      if (q && !`${tx.name} ${CATEGORY_LABELS[tx.categoryKey]}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, period, typeFilter, catFilter, query]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.amount >= 0) income += tx.amount;
      else expense += Math.abs(tx.amount);
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const groups = useMemo(() => {
    const sorted = [...filtered].sort((a, b) =>
      a.dateISO === b.dateISO ? b.time.localeCompare(a.time) : b.dateISO.localeCompare(a.dateISO),
    );
    const map = new Map<string, ActivityTransaction[]>();
    for (const tx of sorted) {
      const list = map.get(tx.dateISO) ?? [];
      list.push(tx);
      map.set(tx.dateISO, list);
    }
    return [...map.entries()];
  }, [filtered]);

  const filtersActive = query.trim() !== "" || typeFilter !== "all" || catFilter !== "all";
  const clearFilters = () => {
    setQuery("");
    setTypeFilter("all");
    setCatFilter("all");
  };

  const selected = items.find((tx) => tx.id === selectedId) ?? null;

  const handleSave = async (updated: ActivityTransaction) => {
    await updateTransaction(updated);
  };

  const handleDelete = async (id: string) => {
    try {
      await removeTransaction(id);
      setSelectedId(null);
    } catch {
      // Hook surfaces the error; sheet stays open so nothing is lost silently.
    }
  };

  return (
    <div className="screen activity-screen">
      {/* ── Header ─────────────────────────────────── */}
      <header className="activity-hero rise">
        <div className="activity-hero-blob" aria-hidden="true" />
        <div className="activity-hero-top">
          <div>
            <p className="eyebrow eyebrow-on-dark">Your money trail</p>
            <h1>Activity</h1>
          </div>
          <button type="button" className="activity-add-btn" onClick={() => setShowAdd(true)}>
            <Plus size={17} /> Add
          </button>
        </div>
        <div className="activity-summary">
          <div className="activity-stat">
            <span className="activity-stat-label"><ArrowDownLeft size={13} /> In</span>
            <strong>{formatINR(totals.income)}</strong>
          </div>
          <div className="activity-stat">
            <span className="activity-stat-label"><ArrowUpRight size={13} /> Out</span>
            <strong>{formatINR(totals.expense)}</strong>
          </div>
          <div className="activity-stat">
            <span className="activity-stat-label">Net</span>
            <strong className={totals.net >= 0 ? "is-net-in" : ""}>
              {formatSignedINR(totals.net)}
            </strong>
          </div>
        </div>
        <p className="activity-count">
          {filtered.length} transaction{filtered.length === 1 ? "" : "s"}
          {period !== "year" ? ` · ${PERIODS.find((p) => p.id === period)?.label}` : ""}
        </p>
      </header>

      {loading ? (
        <div className="db-state rise" aria-live="polite">
          <span className="db-spinner" aria-hidden="true" />
          <p>Loading your transactions…</p>
        </div>
      ) : error && items.length === 0 ? (
        <div className="db-state rise" role="alert">
          <h2>Couldn't load transactions</h2>
          <p>{error}</p>
          <button type="button" className="m3-btn m3-btn-filled" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div className="db-banner" role="alert">
              <span>{error}</span>
              <button type="button" className="db-banner-btn" onClick={() => void reload()}>
                Retry
              </button>
            </div>
          )}

      {/* ── Controls ───────────────────────────────── */}
      <div className="activity-controls rise" style={{ animationDelay: "80ms" }}>
        <div className="seg-control" role="tablist" aria-label="Period">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={period === p.id}
              className={period === p.id ? "is-active" : ""}
              onClick={() => setPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="search-field">
          <Search size={18} className="search-icon" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transactions or categories"
            aria-label="Search transactions"
          />
          {query && (
            <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={16} />
            </button>
          )}
        </label>

        <div className="chip-row" aria-label="Type filter">
          <button type="button" className={`chip${typeFilter === "all" ? " is-active" : ""}`} onClick={() => setTypeFilter("all")}>
            All
          </button>
          <button type="button" className={`chip${typeFilter === "income" ? " is-active" : ""}`} onClick={() => setTypeFilter("income")}>
            <ArrowDownLeft size={14} /> Income
          </button>
          <button type="button" className={`chip${typeFilter === "expense" ? " is-active" : ""}`} onClick={() => setTypeFilter("expense")}>
            <ArrowUpRight size={14} /> Expense
          </button>
          {filtersActive && (
            <button type="button" className="chip chip-clear" onClick={clearFilters}>
              <X size={14} /> Clear all
            </button>
          )}
        </div>

        <div className="chip-row chip-row-scroll" aria-label="Category filter">
          <button type="button" className={`chip${catFilter === "all" ? " is-active" : ""}`} onClick={() => setCatFilter("all")}>
            All categories
          </button>
          {CATEGORY_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className={`chip${catFilter === key ? " is-active" : ""}`}
              onClick={() => setCatFilter(key)}
            >
              <span className="legend-dot" style={{ background: theme.categories[key] }} />
              {CATEGORY_LABELS[key]}
            </button>
          ))}
        </div>
      </div>

      {/* ── Grouped history ────────────────────────── */}
      {groups.length === 0 ? (
        <div className="empty-state rise" style={{ animationDelay: "140ms" }}>
          <span className="empty-icon"><Funnel size={30} /></span>
          <h2>Nothing in this stream</h2>
          <p>No transactions match your current filters for this period.</p>
          {filtersActive && (
            <button type="button" className="m3-btn m3-btn-filled" onClick={clearFilters}>
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        groups.map(([dateISO, dayTxs], gi) => {
          const dayNet = dayTxs.reduce((sum, tx) => sum + tx.amount, 0);
          return (
            <section key={dateISO} className="tx-group rise" style={{ animationDelay: `${140 + gi * 60}ms` }} aria-label={dayLabel(dateISO)}>
              <div className="day-head">
                <h2>{dayLabel(dateISO)}</h2>
                <span
                  className={`day-net${dayNet >= 0 ? " is-in" : ""}`}
                  style={dayNet >= 0 ? { color: textVariant(theme.modes[prefs.mode].accentGreen, theme.modes[prefs.mode].surface) } : undefined}
                >
                  {formatSignedINR(dayNet)}
                </span>
              </div>
              <ul className="group-rows">
                {dayTxs.map((tx) => (
                  <TxRow
                    key={tx.id}
                    name={tx.name}
                    detail={`${CATEGORY_LABELS[tx.categoryKey]} · ${tx.time}`}
                    amount={formatSignedINR(tx.amount)}
                    positive={tx.amount >= 0}
                    icon={tx.icon}
                    color={theme.categories[tx.categoryKey]}
                    onSelect={() => setSelectedId(tx.id)}
                    trailing={
                      <span className="tx-trailing">
                        {tx.recurring && <Repeat size={14} className="tx-recurring" aria-label="Recurring" />}
                        <ChevronRight size={16} className="tx-chevron" />
                      </span>
                    }
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}

        </>
      )}

      {showAdd && (
        <AddTransactionSheet
          onClose={() => setShowAdd(false)}
          onCreate={async (input) => {
            await createTransaction(input);
          }}
        />
      )}

      {selected && (
        <TxDetailSheet
          tx={selected}
          onClose={() => setSelectedId(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
