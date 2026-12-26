import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Clock,
  IndianRupee,
  Loader2,
  Lock,
  Repeat,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  Chip,
  IconButton,
  SegmentedControl,
  TextField,
  ValueScoreChips,
} from '@/components';
import {
  createCaptureFingerprint,
  parsePaymentScreenshotText,
  type ParsedScreenshotResult,
} from '@/capture/parseScreenshot';
import { calculateTimeCost } from '@/finance/calculations';
import { getVisibleCategories } from '@/finance/categories';
import { type PaymentMethod, type TransactionType, type ValueScore } from '@/finance/models';
import { formatPaise, parseRupeeInputToPaise } from '@/finance/money';
import {
  clearTempScreenshot,
  isSmartCaptureNative,
  pickAndScanScreenshot,
  type SmartCaptureImageResult,
} from '@/native/smartCapture';
import { useRouter, type QuickAddMode } from '@/navigation/RouterContext';
import { useFinance } from '@/state/FinanceContext';
import { useTheme } from '@/theme/ThemeContext';
import './QuickAddSheet.css';

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'upi', label: 'UPI' },
  { id: 'card', label: 'Card' },
  { id: 'cash', label: 'Cash' },
  { id: 'bank', label: 'Bank' },
];

interface ActionOption {
  mode: Exclude<QuickAddMode, 'menu'>;
  title: string;
  subtitle: string;
  tag: string;
  tone: 'primary' | 'secondary' | 'tertiary';
  icon: typeof ArrowUpRight;
}

const QUICK_ADD_OPTIONS: ActionOption[] = [
  {
    mode: 'expense',
    title: 'Add Expense',
    subtitle: 'Log spend with live Time-Cost',
    tag: 'Manual',
    tone: 'primary',
    icon: ArrowUpRight,
  },
  {
    mode: 'income',
    title: 'Add Income',
    subtitle: 'Salary, allowance, or refunds',
    tag: 'Manual',
    tone: 'secondary',
    icon: ArrowDownLeft,
  },
  {
    mode: 'screenshot',
    title: 'Scan screenshot',
    subtitle: 'Offline OCR review before saving',
    tag: 'On-device',
    tone: 'tertiary',
    icon: Camera,
  },
];

type ScanPhase = 'idle' | 'scanning' | 'review' | 'no-text' | 'unsupported' | 'error';

export function QuickAddSheet() {
  const { quickAddOpen, quickAddMode, setQuickAddMode, closeQuickAdd } = useRouter();
  const { customization } = useTheme();
  const { profile, categories, todayDate, safeToSpend, addTransaction } =
    useFinance();

  const visibleExpenseCats = useMemo(
    () => getVisibleCategories(categories, 'expense'),
    [categories]
  );
  const visibleIncomeCats = useMemo(
    () => getVisibleCategories(categories, 'income'),
    [categories]
  );
  const categoriesRef = useRef(categories);
  const visibleExpenseRef = useRef(visibleExpenseCats);
  const visibleIncomeRef = useRef(visibleIncomeCats);
  categoriesRef.current = categories;
  visibleExpenseRef.current = visibleExpenseCats;
  visibleIncomeRef.current = visibleIncomeCats;

  // Duplicate-save protection across repeated taps & re-delivered share intents
  const committedFingerprintsRef = useRef<Set<string>>(new Set());

  // Manual Expense / Income form states
  const [amountInput, setAmountInput] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<string>('Food');
  const [categoryId, setCategoryId] = useState<string | undefined>('cat_exp_food');
  const [date, setDate] = useState<string>(todayDate);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [valueScore, setValueScore] = useState<ValueScore | null>(null);
  const [isRecurringBill, setIsRecurringBill] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Smart Capture states (never retains screenshots permanently)
  const [scanPhase, setScanPhase] = useState<ScanPhase>('idle');
  const [scanErrorMsg, setScanErrorMsg] = useState<string | null>(null);
  const [captureId, setCaptureId] = useState<string | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<ParsedScreenshotResult | null>(null);
  const [reviewType, setReviewType] = useState<TransactionType>('expense');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const webObjectUrlRef = useRef<string | null>(null);

  const cleanupScreenshot = () => {
    if (webObjectUrlRef.current) {
      URL.revokeObjectURL(webObjectUrlRef.current);
      webObjectUrlRef.current = null;
    }
    setScreenshotPreview(null);
    setScreenshotName(null);
    setParsedResult(null);
    setCaptureId(null);
    setScanPhase('idle');
    setScanErrorMsg(null);
    void clearTempScreenshot();
  };

  const applyNativeScanResult = (res: SmartCaptureImageResult) => {
    if (res.status === 'cancelled') {
      setScanPhase('idle');
      return;
    }
    if (res.status === 'unsupported' || res.status === 'too-large') {
      setScanPhase('unsupported');
      setScanErrorMsg(res.errorMessage ?? 'Unsupported or oversized screenshot.');
      return;
    }
    if (res.status === 'error') {
      setScanPhase('error');
      setScanErrorMsg(res.errorMessage ?? 'On-device OCR could not read this screenshot.');
      return;
    }

    const parsed = parsePaymentScreenshotText(res.text ?? '', todayDate, categoriesRef.current);
    setCaptureId(res.captureId ?? null);
    setScreenshotPreview(res.previewDataUrl ?? null);
    setParsedResult(parsed);

    if (parsed.hasNoUsableText) {
      setScanPhase('no-text');
      return;
    }

    const nextType: TransactionType = parsed.type ?? 'expense';
    setReviewType(nextType);
    setAmountInput(
      parsed.amountPaise ? formatPaise(parsed.amountPaise).replace(/,/g, '') : ''
    );
    setMerchant(parsed.merchant ?? '');
    setDate(parsed.date ?? todayDate);
    setPaymentMethod(parsed.paymentMethod ?? 'upi');
    setValueScore(null);
    setIsRecurringBill(false);
    setFormError(null);

    if (parsed.suggestedCategory) {
      setCategory(parsed.suggestedCategory);
      setCategoryId(parsed.suggestedCategoryId);
    } else {
      const fallback = (nextType === 'expense' ? visibleExpenseRef.current : visibleIncomeRef.current)[0];
      setCategory(fallback?.name ?? 'Other');
      setCategoryId(fallback?.id);
    }
    setScanPhase('review');
  };

  // Listen for Android Share Sheet images
  useEffect(() => {
    const onShared = (evt: Event) => {
      const detail = (evt as CustomEvent<SmartCaptureImageResult>).detail;
      if (detail) applyNativeScanResult(detail);
    };
    window.addEventListener('cashdrift:smart-capture-shared', onShared);
    return () => {
      window.removeEventListener('cashdrift:smart-capture-shared', onShared);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayDate]);

  // Reset form defaults only when opening or switching mode (never mid-edit)
  useEffect(() => {
    if (!quickAddOpen) return;
    setFormError(null);
    if (quickAddMode === 'expense') {
      const def = visibleExpenseRef.current[0];
      setCategory(def?.name ?? 'Other');
      setCategoryId(def?.id);
      setPaymentMethod('upi');
      setIsRecurringBill(false);
      setDate(todayDate);
    } else if (quickAddMode === 'income') {
      const def = visibleIncomeRef.current[0];
      setCategory(def?.name ?? 'Other');
      setCategoryId(def?.id);
      setPaymentMethod('bank');
      setValueScore(null);
      setIsRecurringBill(false);
      setDate(todayDate);
    }
  }, [quickAddOpen, quickAddMode, todayDate]);

  useEffect(() => {
    return () => {
      if (webObjectUrlRef.current) URL.revokeObjectURL(webObjectUrlRef.current);
    };
  }, []);

  const activeType: TransactionType =
    quickAddMode === 'income' ? 'income' : quickAddMode === 'screenshot' ? reviewType : 'expense';

  const parsedPaise = useMemo(() => parseRupeeInputToPaise(amountInput), [amountInput]);
  const liveTimeCost = useMemo(() => {
    if (activeType !== 'expense' || !parsedPaise || parsedPaise <= 0) return null;
    return calculateTimeCost(parsedPaise, profile, safeToSpend.totalDays);
  }, [activeType, parsedPaise, profile, safeToSpend.totalDays]);

  const clearForm = () => {
    setAmountInput('');
    setMerchant('');
    setValueScore(null);
    setIsRecurringBill(false);
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (quickAddMode !== 'expense' && quickAddMode !== 'income' && !(quickAddMode === 'screenshot' && scanPhase === 'review')) {
      return;
    }

    if (!parsedPaise || parsedPaise <= 0) {
      setFormError('Enter a valid positive amount in ₹ (up to 2 decimals).');
      return;
    }

    const trimmedMerchant = merchant.trim();
    if (!trimmedMerchant) {
      setFormError(
        activeType === 'expense'
          ? 'Add a merchant or short description.'
          : 'Add a source or short description.'
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError('Choose a valid date.');
      return;
    }

    if (quickAddMode === 'screenshot') {
      const fp = createCaptureFingerprint(captureId, parsedPaise, trimmedMerchant, date);
      if (committedFingerprintsRef.current.has(fp)) {
        setFormError('This scanned transaction was already saved.');
        return;
      }
      committedFingerprintsRef.current.add(fp);
    }

    try {
      setSaving(true);
      setFormError(null);
      await addTransaction({
        type: activeType,
        amountPaise: parsedPaise,
        merchant: trimmedMerchant,
        category,
        categoryId,
        date,
        paymentMethod,
        valueScore: activeType === 'expense' ? valueScore : null,
        isRecurringBill: activeType === 'expense' ? isRecurringBill : false,
      });
      if (quickAddMode === 'screenshot') cleanupScreenshot();
      clearForm();
      closeQuickAdd();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save to local database.');
    } finally {
      setSaving(false);
    }
  };

  const handleChooseScreenshot = async () => {
    if (isSmartCaptureNative()) {
      setScanPhase('scanning');
      setScanErrorMsg(null);
      const res = await pickAndScanScreenshot();
      applyNativeScanResult(res);
      return;
    }
    fileInputRef.current?.click();
  };

  const handleWebFilePicked = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setScanPhase('unsupported');
      setScanErrorMsg('Unsupported image type. Choose a PNG, JPEG, or WebP screenshot.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setScanPhase('unsupported');
      setScanErrorMsg('Screenshot is larger than 15 MB. Please choose a smaller image.');
      return;
    }
    if (webObjectUrlRef.current) URL.revokeObjectURL(webObjectUrlRef.current);
    const url = URL.createObjectURL(file);
    webObjectUrlRef.current = url;
    setScreenshotPreview(url);
    setScreenshotName(file.name);
    setScanPhase('idle');
    setScanErrorMsg(null);
  };

  const isFormMode = quickAddMode === 'expense' || quickAddMode === 'income';
  const isReviewMode = quickAddMode === 'screenshot' && scanPhase === 'review';

  const title =
    quickAddMode === 'expense'
      ? 'Add Expense'
      : quickAddMode === 'income'
        ? 'Add Income'
        : quickAddMode === 'screenshot'
          ? isReviewMode
            ? 'Review Screenshot'
            : 'Scan Screenshot'
          : 'Quick Add';

  const subtitle =
    quickAddMode === 'expense'
      ? 'Saved privately to this device'
      : quickAddMode === 'income'
        ? 'Stored locally in IndexedDB'
        : quickAddMode === 'screenshot'
          ? isReviewMode
            ? 'Edit any field & confirm before saving'
            : '100% offline on-device OCR'
          : 'Choose how you want to add an entry';

  const activeCategoryList = activeType === 'expense' ? visibleExpenseCats : visibleIncomeCats;

  return (
    <BottomSheet
      open={quickAddOpen}
      onClose={() => {
        setFormError(null);
        if (quickAddMode === 'screenshot') cleanupScreenshot();
        closeQuickAdd();
      }}
      title={title}
      subtitle={subtitle}
      leadingAction={
        quickAddMode !== 'menu' ? (
          <IconButton
            label="Back to Quick Add options"
            icon={<ArrowLeft />}
            variant="standard"
            size="sm"
            onClick={() => {
              setFormError(null);
              if (quickAddMode === 'screenshot') cleanupScreenshot();
              setQuickAddMode('menu');
            }}
          />
        ) : undefined
      }
      footer={
        isFormMode || isReviewMode ? (
          <>
            <Button
              variant="outline"
              onClick={() => {
                setFormError(null);
                if (isReviewMode) cleanupScreenshot();
                setQuickAddMode('menu');
              }}
              fullWidth
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="cd-quick-add-form"
              disabled={saving}
              fullWidth
            >
              {saving
                ? 'Saving…'
                : isReviewMode
                  ? 'Confirm & Save'
                  : quickAddMode === 'expense'
                    ? 'Save Expense'
                    : 'Save Income'}
            </Button>
          </>
        ) : quickAddMode === 'screenshot' ? (
          <>
            <Button
              variant="outline"
              onClick={() => {
                cleanupScreenshot();
                setQuickAddMode('menu');
              }}
              fullWidth
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                cleanupScreenshot();
                setQuickAddMode('expense');
              }}
              fullWidth
            >
              Enter manually
            </Button>
          </>
        ) : undefined
      }
    >
      {quickAddMode === 'menu' ? (
        <div className="cd-qa-list">
          {QUICK_ADD_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.mode}
                type="button"
                className="cd-qa-item"
                onClick={() => setQuickAddMode(opt.mode)}
              >
                <span className={`cd-qa-icon cd-qa-icon--${opt.tone}`} aria-hidden="true">
                  <Icon />
                </span>
                <span className="cd-qa-text">
                  <span className="cd-qa-title-row">
                    <span className="cd-qa-title">{opt.title}</span>
                    <span className="cd-qa-tag">{opt.tag}</span>
                  </span>
                  <span className="cd-qa-sub">{opt.subtitle}</span>
                </span>
                <ChevronRight className="cd-qa-chevron" aria-hidden="true" />
              </button>
            );
          })}

          <div className="cd-qa-privacy">
            <Lock size={14} aria-hidden="true" />
            <span>Offline-first · nothing is ever committed silently or uploaded.</span>
          </div>
        </div>
      ) : isFormMode || isReviewMode ? (
        <form id="cd-quick-add-form" className="cd-qa-form" onSubmit={handleSubmit} noValidate>
          {isReviewMode ? (
            <>
              {screenshotPreview ? (
                <div className="cd-qa-ocr-thumb-wrap">
                  <img
                    src={screenshotPreview}
                    alt="Scanned payment screenshot preview"
                    className="cd-qa-ocr-thumb"
                  />
                  <div className="cd-qa-ocr-meta">
                    <strong>Review extracted fields</strong>
                    <span>Temporary image clears automatically after save or cancel.</span>
                  </div>
                </div>
              ) : null}

              {parsedResult && parsedResult.uncertainFields.length > 0 ? (
                <div className="cd-qa-honest-note" role="status">
                  <AlertCircle size={15} aria-hidden="true" />
                  <div>
                    <strong>Please verify highlighted fields</strong>
                    <p>
                      Uncertain or missing: {parsedResult.uncertainFields.join(', ')}. Never saved automatically.
                    </p>
                  </div>
                </div>
              ) : null}

              <SegmentedControl<TransactionType>
                ariaLabel="Transaction type"
                value={reviewType}
                onChange={(next) => {
                  setReviewType(next);
                  const def = (next === 'expense' ? visibleExpenseCats : visibleIncomeCats)[0];
                  setCategory(def?.name ?? 'Other');
                  setCategoryId(def?.id);
                }}
                fullWidth
                options={[
                  { value: 'expense', label: 'Expense' },
                  { value: 'income', label: 'Income' },
                ]}
              />

              {parsedResult && parsedResult.amountCandidates.length > 1 ? (
                <div className="cd-qa-field-group">
                  <span className="cd-qa-field-lbl">Detected amounts (tap to switch)</span>
                  <div className="cd-qa-chip-wrap">
                    {parsedResult.amountCandidates.map((cand) => {
                      const val = formatPaise(cand.amountPaise).replace(/,/g, '');
                      return (
                        <Chip
                          key={cand.amountPaise}
                          tone="primary"
                          selected={parsedPaise === cand.amountPaise}
                          onClick={() => setAmountInput(val)}
                        >
                          {formatPaise(cand.amountPaise, { showSymbol: true })}
                        </Chip>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          <TextField
            label="Amount (INR)"
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              if (formError) setFormError(null);
            }}
            inputMode="decimal"
            placeholder="0"
            leading={<IndianRupee />}
            errorText={formError && (!parsedPaise || parsedPaise <= 0) ? formError : undefined}
            helperText={
              !liveTimeCost && activeType === 'expense'
                ? `Time-Cost updates as you type (${profile.mode === 'income' ? 'Income Mode' : 'Student Mode'}).`
                : undefined
            }
          />

          {liveTimeCost ? (
            <div className="cd-qa-timecost" role="status" aria-live="polite">
              <Clock size={14} aria-hidden="true" />
              <span>
                Time-Cost: <strong>{liveTimeCost.fullLabel}</strong>
              </span>
            </div>
          ) : null}

          <TextField
            label={activeType === 'expense' ? 'Merchant or description' : 'Source or description'}
            value={merchant}
            onChange={(e) => {
              setMerchant(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder={activeType === 'expense' ? 'e.g. Filter coffee, Metro' : 'e.g. Monthly stipend'}
          />

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Category</span>
            <div className="cd-qa-chip-wrap">
              {activeCategoryList.map((cat) => (
                <Chip
                  key={cat.id}
                  tone={cat.accent}
                  selected={categoryId === cat.id || category === cat.name}
                  onClick={() => {
                    setCategory(cat.name);
                    setCategoryId(cat.id);
                  }}
                >
                  {cat.name}
                </Chip>
              ))}
            </div>
          </div>

          <div className="cd-qa-two-col">
            <TextField
              label="Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="cd-qa-field-group">
            <span className="cd-qa-field-lbl">Method</span>
            <div className="cd-qa-chip-wrap">
              {PAYMENT_METHODS.map((pm) => (
                <Chip
                  key={pm.id}
                  tone="neutral"
                  selected={paymentMethod === pm.id}
                  onClick={() => setPaymentMethod(pm.id)}
                >
                  {pm.label}
                </Chip>
              ))}
            </div>
          </div>

          {activeType === 'expense' ? (
            <>
              {customization.promptValueScore ? (
                <div className="cd-qa-field-group">
                  <span className="cd-qa-field-lbl">Value Score (optional)</span>
                  <ValueScoreChips value={valueScore} onChange={setValueScore} />
                </div>
              ) : null}

              <div className="cd-qa-field-group">
                <Chip
                  tone="tertiary"
                  selected={isRecurringBill}
                  leadingIcon={<Repeat />}
                  onClick={() => setIsRecurringBill((prev) => !prev)}
                >
                  Recurring fixed bill (avoid double-counting)
                </Chip>
              </div>
            </>
          ) : null}

          {formError && parsedPaise && parsedPaise > 0 ? (
            <p className="cd-qa-error" role="alert">
              {formError}
            </p>
          ) : null}
        </form>
      ) : (
        <div className="cd-qa-preview">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => handleWebFilePicked(e.target.files?.[0])}
          />

          <div className="cd-qa-ocr-box">
            {scanPhase === 'scanning' ? (
              <div className="cd-qa-ocr-empty" role="status">
                <Loader2 size={22} aria-hidden="true" />
                <strong>Reading screenshot on device…</strong>
                <span>Processed locally using bundled OCR — no internet used.</span>
              </div>
            ) : screenshotPreview ? (
              <div className="cd-qa-ocr-thumb-wrap">
                <img
                  src={screenshotPreview}
                  alt="Selected local screenshot preview"
                  className="cd-qa-ocr-thumb"
                />
                <div className="cd-qa-ocr-meta">
                  <strong>{screenshotName ?? 'Selected image'}</strong>
                  <span>Stays strictly in local memory — never uploaded.</span>
                </div>
              </div>
            ) : (
              <div className="cd-qa-ocr-empty">
                <Upload size={22} aria-hidden="true" />
                <strong>Pick a payment screenshot</strong>
                <span>
                  {isSmartCaptureNative()
                    ? 'Uses Android’s zero-permission photo picker & bundled offline OCR.'
                    : 'Or share any UPI / bank screenshot directly to CashDrift on Android.'}
                </span>
              </div>
            )}

            {scanPhase !== 'scanning' ? (
              <Button
                variant="tonal"
                size="sm"
                leadingIcon={<Camera />}
                onClick={() => void handleChooseScreenshot()}
              >
                {screenshotPreview ? 'Choose different screenshot' : 'Select screenshot'}
              </Button>
            ) : null}
          </div>

          {scanPhase === 'no-text' ? (
            <div className="cd-qa-honest-note" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <div>
                <strong>No readable text found</strong>
                <p>The screenshot may be blurry, cropped, or graphical. Try another image or enter manually below.</p>
              </div>
            </div>
          ) : scanPhase === 'unsupported' || scanPhase === 'error' ? (
            <div className="cd-qa-honest-note" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <div>
                <strong>{scanPhase === 'unsupported' ? 'Unsupported image' : 'Could not scan screenshot'}</strong>
                <p>{scanErrorMsg ?? 'Try a PNG, JPEG, or WebP screenshot under 15 MB, or enter manually.'}</p>
              </div>
            </div>
          ) : !isSmartCaptureNative() ? (
            <div className="cd-qa-honest-note" role="status">
              <ShieldCheck size={16} aria-hidden="true" />
              <div>
                <strong>Native offline OCR runs on Android</strong>
                <p>
                  In the browser preview, you can verify image selection only. In the Android APK, bundled on-device ML Kit extracts fields privately without uploading anything.
                </p>
              </div>
            </div>
          ) : null}

          <ul className="cd-qa-bullets">
            <li>Zero broad storage permissions — uses Android Share Sheet or System Photo Picker.</li>
            <li>Temporary cached screenshots are deleted immediately after OCR or cancel.</li>
            <li>Every extracted field stays editable and requires your confirmation before saving.</li>
          </ul>
        </div>
      )}
    </BottomSheet>
  );
}
