import { lazy, Suspense, useEffect, useRef } from 'react';
import { ThemeProvider, useTheme } from './theme/ThemeContext';
import { FinanceProvider, useFinance } from './state/FinanceContext';
import { RouterProvider, useRouter } from './navigation/RouterContext';
import { IS_DEV, isPrimaryRoute } from './navigation/routes';
import { exitAndroidApp, registerAndroidBackHandler } from './native/androidBridge';
import { StartupSplash } from './components/StartupSplash/StartupSplash';
import { AppShell } from './shell/AppShell';
import { QuickAddSheet } from './shell/QuickAddSheet';
import { OnboardingFlow } from './onboarding/OnboardingFlow';
import { CustomizationStudioScreen } from './studio/CustomizationStudioScreen';
import { RecurringBillsScreen } from './bills/RecurringBillsScreen';
import { CategoriesScreen } from './categories/CategoriesScreen';
import { RemindersScreen } from './reminders/RemindersScreen';
import { consumePendingSharedScreenshot, listenForSharedScreenshots } from './native/smartCapture';
import { consumePendingReminderTap, listenForReminderTaps } from './native/reminders';

const DevDesignSystemPreview = IS_DEV
  ? lazy(() =>
      import('./preview/DesignSystemPreview').then((m) => ({
        default: m.DesignSystemPreview,
      }))
    )
  : null;

function RootSwitch() {
  const { route, navigate, quickAddOpen, openQuickAdd, closeQuickAdd, lastPrimaryRoute } = useRouter();
  const { ready, onboardingComplete, profile } = useFinance();
  const { customizationReady } = useTheme();
  const appliedStartRouteRef = useRef(false);

  const appReady = ready && customizationReady;

  // Android hardware back button handling (Capacitor App plugin; no-op on web)
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (quickAddOpen) {
        closeQuickAdd();
        return;
      }
      if (!isPrimaryRoute(route)) {
        navigate(lastPrimaryRoute, { replace: true });
        return;
      }
      if (window.history.length > 1) {
        window.history.back();
        return;
      }
      void exitAndroidApp();
    });
  }, [quickAddOpen, closeQuickAdd, route, lastPrimaryRoute, navigate]);

  // Auto-open Quick Add -> Scan screenshot when a screenshot is shared to CashDrift
  useEffect(() => {
    if (!appReady || !onboardingComplete) return;
    void consumePendingSharedScreenshot().then((res) => {
      if (res.status === 'ok' || res.status === 'unsupported' || res.status === 'too-large' || res.status === 'error') {
        window.dispatchEvent(new CustomEvent('cashdrift:smart-capture-shared', { detail: res }));
        openQuickAdd('screenshot');
      }
    });
    return listenForSharedScreenshots((res) => {
      window.dispatchEvent(new CustomEvent('cashdrift:smart-capture-shared', { detail: res }));
      openQuickAdd('screenshot');
    });
  }, [appReady, onboardingComplete, openQuickAdd]);

  // Handle notification tap deep-links (opens linked bill or Reminders screen)
  useEffect(() => {
    if (!appReady || !onboardingComplete) return;
    void consumePendingReminderTap().then((tap) => {
      if (tap) navigate(tap.route);
    });
    return listenForReminderTaps((tap) => {
      navigate(tap.route);
    });
  }, [appReady, onboardingComplete, navigate]);

  // Honor preferred first screen ONLY on initial launch with no explicit route hash
  useEffect(() => {
    if (!appReady || !onboardingComplete || appliedStartRouteRef.current) return;
    appliedStartRouteRef.current = true;
    const rawHash = window.location.hash;
    const isDefaultLaunch = !rawHash || rawHash === '#' || rawHash === '#/' || rawHash === '#/home';
    const pref = profile.defaultStartRoute;
    if (isDefaultLaunch && pref && pref !== 'home') {
      navigate(pref, { replace: true });
    }
  }, [appReady, onboardingComplete, profile.defaultStartRoute, navigate]);

  let content: JSX.Element | null = null;

  if (IS_DEV && DevDesignSystemPreview && route === 'design-system') {
    content = (
      <Suspense fallback={null}>
        <DevDesignSystemPreview />
      </Suspense>
    );
  } else if (appReady) {
    if (!onboardingComplete) {
      content = <OnboardingFlow />;
    } else if (route === 'studio') {
      content = <CustomizationStudioScreen />;
    } else if (route === 'bills') {
      content = <RecurringBillsScreen />;
    } else if (route === 'categories') {
      content = <CategoriesScreen />;
    } else if (route === 'reminders') {
      content = <RemindersScreen />;
    } else {
      content = <AppShell />;
    }
  }

  return (
    <>
      {content}
      {appReady && onboardingComplete && route !== 'design-system' ? <QuickAddSheet /> : null}
      {!appReady ? <StartupSplash /> : null}
    </>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <FinanceProvider>
        <RouterProvider>
          <RootSwitch />
        </RouterProvider>
      </FinanceProvider>
    </ThemeProvider>
  );
}

export default App;
