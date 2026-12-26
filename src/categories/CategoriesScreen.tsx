import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  EyeOff,
  IndianRupee,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  CategoryIconGlyph,
  Chip,
  IconButton,
  LinearProgress,
  SegmentedControl,
  Surface,
  TextField,
} from '@/components';
import {
  CATEGORY_ACCENTS,
  CATEGORY_ICON_KEYS,
  sortCategories,
  type CategoryAccent,
  type CategoryIconKey,
  type CategoryRecord,
  type CategoryType,
} from '@/finance/categories';
import type { CategoryBudgetPeriod } from '@/finance/categoryBudgets';
import { formatPaise, parseRupeeInputToPaise } from '@/finance/money';
import { useRouter } from '@/navigation/RouterContext';
import { useFinance } from '@/state/FinanceContext';
import { useTheme } from '@/theme/ThemeContext';
import './CategoriesScreen.css';

type ScreenTab = 'categories' | 'budgets';

export function CategoriesScreen() {
  const { navigate } = useRouter();
  const { customization, updatePreferences } = useTheme();
  const {
    categories,
    categoryBudgetProgress,
    addCategory,
    updateCategory,
    reorderCategory,
    deleteCategory,
    restoreDefaultCats,
    saveCategoryBudget,
    deleteCategoryBudget,
  } = useFinance();

  const [tab, setTab] = useState<ScreenTab>('categories');
  const [catType, setCatType] = useState<CategoryType>('expense');

  // Category modal state
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryRecord | null>(null);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState<CategoryIconKey>('tag');
  const [catAccent, setCatAccent] = useState<CategoryAccent>('primary');
  const [catError, setCatError] = useState<string | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Budget modal state
  const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
  const [budgetCatId, setBudgetCatId] = useState<string>('');
  const [budgetLimitInput, setBudgetLimitInput] = useState('');
  const [budgetPeriod, setBudgetPeriod] = useState<CategoryBudgetPeriod>('cycle');
  const [budgetError, setBudgetError] = useState<string | null>(null);

  const visibleTypeCats = sortCategories(categories, catType);
  const expenseCats = sortCategories(categories, 'expense');

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2800);
  };

  const openCreateCat = () => {
    setEditingCat(null);
    setCatName('');
    setCatIcon(catType === 'income' ? 'wallet' : 'sparkles');
    setCatAccent(catType === 'income' ? 'secondary' : 'primary');
    setCatError(null);
    setConfirmDeleteCatId(null);
    setCatSheetOpen(true);
  };

  const openEditCat = (cat: CategoryRecord) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatIcon(cat.iconKey);
    setCatAccent(cat.accent);
    setCatError(null);
    setConfirmDeleteCatId(null);
    setCatSheetOpen(true);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (editingCat) {
      const res = await updateCategory(editingCat.id, {
        name: catName,
        iconKey: catIcon,
        accent: catAccent,
      });
      if (res.error) {
        setCatError(res.error);
        return;
      }
      flashNotice(`Updated "${catName.trim()}" — past transactions preserved.`);
    } else {
      const res = await addCategory({
        type: catType,
        name: catName,
        iconKey: catIcon,
        accent: catAccent,
      });
      if (res.error) {
        setCatError(res.error);
        return;
      }
      flashNotice(`Added "${catName.trim()}".`);
    }
    setCatSheetOpen(false);
  };

  const handleDeleteCat = async (id: string) => {
    if (confirmDeleteCatId !== id) {
      setConfirmDeleteCatId(id);
      return;
    }
    await deleteCategory(id);
    setConfirmDeleteCatId(null);
    setCatSheetOpen(false);
    flashNotice('Category removed — historical transactions keep their original label.');
  };

  const openNewBudget = () => {
    const firstAvailable = expenseCats[0];
    setBudgetCatId(firstAvailable?.id ?? '');
    setBudgetLimitInput('');
    setBudgetPeriod('cycle');
    setBudgetError(null);
    setBudgetSheetOpen(true);
  };

  const handleSaveBudget = async (e: FormEvent) => {
    e.preventDefault();
    const limitPaise = parseRupeeInputToPaise(budgetLimitInput);
    const cat = expenseCats.find((c) => c.id === budgetCatId);
    if (!cat) {
      setBudgetError('Select a category.');
      return;
    }
    if (!limitPaise || limitPaise <= 0) {
      setBudgetError('Enter a positive spending limit in ₹.');
      return;
    }
    await saveCategoryBudget({
      categoryId: cat.id,
      categoryName: cat.name,
      limitPaise,
      period: budgetPeriod,
    });
    setBudgetSheetOpen(false);
    flashNotice(`Budget set for ${cat.name}. Does not double-count in Safe-to-Spend.`);
  };

  return (
    <div className="cd-catmgr-shell">
      <header className="cd-studio-topbar">
        <div className="cd-studio-topbar-inner">
          <div className="cd-studio-topbar-left">
            <IconButton
              label="Back to You"
              icon={<ArrowLeft />}
              variant="tonal"
              size="sm"
              onClick={() => navigate('you')}
            />
            <div>
              <h1 className="cd-studio-title">Categories & Budgets</h1>
              <span className="cd-studio-subtitle">Tailored labels & optional spending limits</span>
            </div>
          </div>
          <IconButton
            label={tab === 'categories' ? 'Add category' : 'Add category budget'}
            icon={<Plus />}
            variant="filled"
            size="sm"
            onClick={tab === 'categories' ? openCreateCat : openNewBudget}
          />
        </div>
      </header>

      <main className="cd-studio-main">
        <SegmentedControl<ScreenTab>
          ariaLabel="Categories and budgets tabs"
          value={tab}
          onChange={setTab}
          fullWidth
          options={[
            { value: 'categories', label: 'Categories' },
            { value: 'budgets', label: 'Budgets' },
          ]}
        />

        {notice ? (
          <p className="cd-studio-lock-note" role="status">
            {notice}
          </p>
        ) : null}

        {tab === 'categories' ? (
          <>
            <SegmentedControl<CategoryType>
              ariaLabel="Category type"
              value={catType}
              onChange={setCatType}
              fullWidth
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
              ]}
            />

            <Surface level="lowest" bordered radius="xl" padded={false}>
              {visibleTypeCats.map((cat, idx) => (
                <div
                  key={cat.id}
                  className={`cd-catmgr-row ${cat.hidden ? 'is-hidden' : ''}`}
                >
                  <span className={`cd-tx-icon cd-tx-icon--${cat.accent}`} aria-hidden="true">
                    <CategoryIconGlyph iconKey={cat.iconKey} />
                  </span>
                  <div className="cd-catmgr-info">
                    <strong>
                      {cat.name}
                      {cat.hidden ? <span className="cd-lock-tag">Hidden</span> : null}
                    </strong>
                    <span>{cat.isDefault ? 'Default category' : 'Custom category'}</span>
                  </div>
                  <div className="cd-layout-actions">
                    <IconButton
                      label={`Move ${cat.name} up`}
                      icon={<ArrowUp />}
                      size="sm"
                      variant="standard"
                      disabled={idx === 0}
                      onClick={() => reorderCategory(cat.id, 'up')}
                    />
                    <IconButton
                      label={`Move ${cat.name} down`}
                      icon={<ArrowDown />}
                      size="sm"
                      variant="standard"
                      disabled={idx === visibleTypeCats.length - 1}
                      onClick={() => reorderCategory(cat.id, 'down')}
                    />
                    <IconButton
                      label={cat.hidden ? `Show ${cat.name}` : `Hide ${cat.name}`}
                      icon={cat.hidden ? <EyeOff /> : <Eye />}
                      size="sm"
                      variant="standard"
                      onClick={() => updateCategory(cat.id, { hidden: !cat.hidden })}
                    />
                    <IconButton
                      label={`Edit ${cat.name}`}
                      icon={<Pencil />}
                      size="sm"
                      variant="standard"
                      onClick={() => openEditCat(cat)}
                    />
                  </div>
                </div>
              ))}
            </Surface>

            <Button
              variant="outline"
              size="sm"
              leadingIcon={<RotateCcw />}
              onClick={async () => {
                await restoreDefaultCats();
                flashNotice('Default categories restored. Custom categories & history preserved.');
              }}
              fullWidth
            >
              Restore default categories
            </Button>
          </>
        ) : (
          <>
            <Surface level="container" radius="xl" className="cd-catbudget-toggle">
              <div>
                <strong>Category budgets</strong>
                <span>Optional spending limits — never double-counted in Safe-to-Spend.</span>
              </div>
              <Chip
                tone="secondary"
                selected={customization.enableCategoryBudgets}
                onClick={() =>
                  updatePreferences({
                    enableCategoryBudgets: !customization.enableCategoryBudgets,
                  })
                }
              >
                {customization.enableCategoryBudgets ? 'Enabled' : 'Disabled'}
              </Chip>
            </Surface>

            {!customization.enableCategoryBudgets ? (
              <p className="cd-studio-hint">
                Category budgets are turned off. Your saved limits are kept safely and can be re-enabled anytime.
              </p>
            ) : categoryBudgetProgress.length === 0 ? (
              <Surface level="low" bordered radius="xl" className="cd-goal-empty">
                <h3>No category limits yet</h3>
                <p>
                  Optionally set calm limits like Food ₹3,000 or Transport ₹1,000 without affecting your global Safe-to-Spend total.
                </p>
                <Button variant="primary" size="sm" leadingIcon={<Plus />} onClick={openNewBudget}>
                  Add category budget
                </Button>
              </Surface>
            ) : (
              <div className="cd-bills-list">
                {categoryBudgetProgress.map((item) => {
                  const statusTone =
                    item.status === 'exceeded'
                      ? 'warm'
                      : item.status === 'approaching'
                        ? 'warm'
                        : 'calm';

                  return (
                    <Surface key={item.budget.id} level="lowest" bordered radius="xl" className="cd-bill-card">
                      <div className="cd-bill-top">
                        <div className="cd-bill-meta">
                          <div className="cd-bill-title-row">
                            <strong>{item.displayName}</strong>
                            <span className={`cd-cb-badge cd-cb-badge--${item.status}`}>
                              {item.status === 'exceeded' ? <AlertCircle size={11} aria-hidden="true" /> : null}
                              {item.status === 'exceeded'
                                ? 'Over limit'
                                : item.status === 'approaching'
                                  ? 'Approaching'
                                  : 'On track'}
                            </span>
                          </div>
                          <span className="cd-bill-sub tabular-nums">
                            {formatPaise(item.spentPaise, { showSymbol: true })} of{' '}
                            {formatPaise(item.budget.limitPaise, { showSymbol: true })} ·{' '}
                            {item.budget.period === 'cycle' ? 'Budget cycle' : 'Calendar month'}
                          </span>
                        </div>
                        <IconButton
                          label={`Delete budget for ${item.displayName}`}
                          icon={<Trash2 />}
                          size="sm"
                          variant="standard"
                          onClick={() => deleteCategoryBudget(item.budget.id)}
                        />
                      </div>

                      <LinearProgress
                        value={item.barPercent}
                        tone={statusTone}
                        size="md"
                        label={
                          item.remainingPaise >= 0
                            ? `${formatPaise(item.remainingPaise, { showSymbol: true })} left`
                            : `${formatPaise(Math.abs(item.remainingPaise) as typeof item.remainingPaise, { showSymbol: true })} over limit`
                        }
                        showPercent
                      />
                    </Surface>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* Category Create/Edit Sheet */}
      <BottomSheet
        open={catSheetOpen}
        onClose={() => setCatSheetOpen(false)}
        title={editingCat ? 'Edit Category' : `New ${catType === 'income' ? 'Income' : 'Expense'} Category`}
        subtitle="Renames & removals never destroy past transactions"
        footer={
          editingCat ? (
            <>
              <Button
                variant={confirmDeleteCatId === editingCat.id ? 'secondary' : 'outline'}
                leadingIcon={<Trash2 />}
                onClick={() => handleDeleteCat(editingCat.id)}
                fullWidth
              >
                {confirmDeleteCatId === editingCat.id ? 'Confirm Remove' : 'Remove'}
              </Button>
              <Button variant="primary" type="submit" form="cd-cat-form" fullWidth>
                Save
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setCatSheetOpen(false)} fullWidth>
                Cancel
              </Button>
              <Button variant="primary" type="submit" form="cd-cat-form" fullWidth>
                Create
              </Button>
            </>
          )
        }
      >
        <form id="cd-cat-form" className="cd-qa-form" onSubmit={handleSaveCategory} noValidate>
          <TextField
            label="Category name"
            value={catName}
            onChange={(e) => {
              setCatName(e.target.value);
              setCatError(null);
            }}
            placeholder="e.g. Subscriptions, Coffee, Gym"
          />

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Accent tone</span>
            <div className="cd-qa-chip-wrap">
              {CATEGORY_ACCENTS.map((acc) => (
                <Chip
                  key={acc}
                  tone={acc}
                  selected={catAccent === acc}
                  onClick={() => setCatAccent(acc)}
                >
                  {acc}
                </Chip>
              ))}
            </div>
          </div>

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Icon</span>
            <div className="cd-icon-picker-grid">
              {CATEGORY_ICON_KEYS.map((ik) => (
                <button
                  key={ik}
                  type="button"
                  aria-label={`Choose ${ik} icon`}
                  aria-pressed={catIcon === ik}
                  className={`cd-icon-pick-btn ${catIcon === ik ? 'is-selected' : ''}`}
                  onClick={() => setCatIcon(ik)}
                >
                  <CategoryIconGlyph iconKey={ik} />
                </button>
              ))}
            </div>
          </div>

          {catError ? <p className="cd-qa-error" role="alert">{catError}</p> : null}
        </form>
      </BottomSheet>

      {/* Budget Create Sheet */}
      <BottomSheet
        open={budgetSheetOpen}
        onClose={() => setBudgetSheetOpen(false)}
        title="Set Category Budget"
        subtitle="Optional spending guardrail · does not alter Safe-to-Spend"
        footer={
          <>
            <Button variant="outline" onClick={() => setBudgetSheetOpen(false)} fullWidth>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="cd-catbudget-form" fullWidth>
              Save Limit
            </Button>
          </>
        }
      >
        <form id="cd-catbudget-form" className="cd-qa-form" onSubmit={handleSaveBudget} noValidate>
          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Category</span>
            <div className="cd-qa-chip-wrap">
              {expenseCats.map((c) => (
                <Chip
                  key={c.id}
                  tone={c.accent}
                  selected={budgetCatId === c.id}
                  onClick={() => setBudgetCatId(c.id)}
                >
                  {c.name}
                </Chip>
              ))}
            </div>
          </div>

          <TextField
            label="Limit amount (INR)"
            value={budgetLimitInput}
            onChange={(e) => {
              setBudgetLimitInput(e.target.value);
              setBudgetError(null);
            }}
            inputMode="decimal"
            leading={<IndianRupee />}
            placeholder="3000"
          />

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Period</span>
            <SegmentedControl<CategoryBudgetPeriod>
              ariaLabel="Category budget period"
              value={budgetPeriod}
              onChange={setBudgetPeriod}
              fullWidth
              options={[
                { value: 'cycle', label: 'Budget Cycle' },
                { value: 'monthly', label: 'Calendar Month' },
              ]}
            />
          </div>

          {budgetError ? <p className="cd-qa-error" role="alert">{budgetError}</p> : null}
        </form>
      </BottomSheet>
    </div>
  );
}
