import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  isPrimaryRoute,
  parseHashToRoute,
  routeToHash,
  type PrimaryRouteId,
  type RouteId,
} from './routes';

export type QuickAddMode = 'menu' | 'expense' | 'income' | 'screenshot';

interface RouterContextValue {
  route: RouteId;
  lastPrimaryRoute: PrimaryRouteId;
  visitedTabs: Record<PrimaryRouteId, boolean>;
  quickAddOpen: boolean;
  quickAddMode: QuickAddMode;
  navigate: (next: RouteId, opts?: { replace?: boolean }) => void;
  openQuickAdd: (initialMode?: QuickAddMode) => void;
  setQuickAddMode: (mode: QuickAddMode) => void;
  closeQuickAdd: () => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

interface HistorySheetState {
  cdSheet?: 'quick-add';
  cdRoute?: RouteId;
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<RouteId>(() => {
    if (typeof window === 'undefined') return 'home';
    return parseHashToRoute(window.location.hash);
  });

  const [lastPrimaryRoute, setLastPrimaryRoute] = useState<PrimaryRouteId>(() => {
    const initial = typeof window === 'undefined' ? 'home' : parseHashToRoute(window.location.hash);
    return isPrimaryRoute(initial) ? initial : 'home';
  });

  const [visitedTabs, setVisitedTabs] = useState<Record<PrimaryRouteId, boolean>>(() => {
    const initial = typeof window === 'undefined' ? 'home' : parseHashToRoute(window.location.hash);
    return {
      home: initial === 'home',
      activity: initial === 'activity',
      goals: initial === 'goals',
      insights: initial === 'insights',
      you: initial === 'you',
    };
  });

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<QuickAddMode>('menu');
  const pushedSheetEntryRef = useRef(false);
  const scrollByTabRef = useRef<Partial<Record<PrimaryRouteId, number>>>({});

  const markVisited = useCallback((r: RouteId) => {
    if (isPrimaryRoute(r)) {
      setLastPrimaryRoute(r);
      setVisitedTabs((prev) => (prev[r] ? prev : { ...prev, [r]: true }));
    }
  }, []);

  useEffect(() => {
    const canonical = routeToHash(route);
    if (window.location.hash !== canonical) {
      window.history.replaceState({ cdRoute: route } satisfies HistorySheetState, '', canonical);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isPrimaryRoute(route)) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const saved = scrollByTabRef.current[route] ?? 0;
    requestAnimationFrame(() => {
      window.scrollTo({ top: saved, behavior: 'auto' });
    });
  }, [route]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const state = (event.state ?? {}) as HistorySheetState;
      if (state.cdSheet === 'quick-add') {
        setQuickAddOpen(true);
        return;
      }

      if (pushedSheetEntryRef.current || quickAddOpen) {
        pushedSheetEntryRef.current = false;
        setQuickAddOpen(false);
        setQuickAddMode('menu');
      }

      const nextRoute = parseHashToRoute(window.location.hash);
      setRoute((prev) => {
        if (isPrimaryRoute(prev)) {
          scrollByTabRef.current[prev] = window.scrollY;
        }
        return nextRoute;
      });
      markVisited(nextRoute);
    };

    const onHashChange = () => {
      const nextRoute = parseHashToRoute(window.location.hash);
      setRoute((prev) => {
        if (isPrimaryRoute(prev)) {
          scrollByTabRef.current[prev] = window.scrollY;
        }
        return nextRoute;
      });
      markVisited(nextRoute);
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [markVisited, quickAddOpen]);

  const navigate = useCallback(
    (next: RouteId, opts?: { replace?: boolean }) => {
      if (isPrimaryRoute(route)) {
        scrollByTabRef.current[route] = window.scrollY;
      }
      setQuickAddOpen(false);
      setQuickAddMode('menu');
      pushedSheetEntryRef.current = false;

      if (next === route && !opts?.replace) return;

      const hash = routeToHash(next);
      const state: HistorySheetState = { cdRoute: next };
      if (opts?.replace) {
        window.history.replaceState(state, '', hash);
      } else {
        window.history.pushState(state, '', hash);
      }
      setRoute(next);
      markVisited(next);
    },
    [markVisited, route]
  );

  const openQuickAdd = useCallback(
    (initialMode: QuickAddMode = 'menu') => {
      setQuickAddMode(initialMode);
      if (!quickAddOpen) {
        setQuickAddOpen(true);
        const state: HistorySheetState = { cdRoute: route, cdSheet: 'quick-add' };
        window.history.pushState(state, '', window.location.hash || routeToHash(route));
        pushedSheetEntryRef.current = true;
      }
    },
    [quickAddOpen, route]
  );

  const closeQuickAdd = useCallback(() => {
    if (!quickAddOpen) return;
    if (pushedSheetEntryRef.current) {
      pushedSheetEntryRef.current = false;
      window.history.back();
    } else {
      setQuickAddOpen(false);
      setQuickAddMode('menu');
    }
  }, [quickAddOpen]);

  const value = useMemo<RouterContextValue>(
    () => ({
      route,
      lastPrimaryRoute,
      visitedTabs,
      quickAddOpen,
      quickAddMode,
      navigate,
      openQuickAdd,
      setQuickAddMode,
      closeQuickAdd,
    }),
    [
      route,
      lastPrimaryRoute,
      visitedTabs,
      quickAddOpen,
      quickAddMode,
      navigate,
      openQuickAdd,
      closeQuickAdd,
    ]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
}
