import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NAV_ITEMS, type TabId } from "./app/navigation";
import { ActivityScreen } from "./screens/ActivityScreen";
import { GoalsScreen } from "./screens/GoalsScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { InsightsScreen } from "./screens/InsightsScreen";
import { StudioScreen } from "./screens/StudioScreen";
import { YouScreen } from "./screens/YouScreen";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { useTheme } from "./theme/ThemeProvider";

export default function App() {
  const { prefs } = useTheme();
  const [tab, setTab] = useState<TabId>("home");
  const [studioOpen, setStudioOpen] = useState(false);
  const scrollByTab = useRef<Partial<Record<TabId, number>>>({});
  const panelRefs = useRef<Partial<Record<TabId, HTMLDivElement | null>>>({});
  const previousTab = useRef<TabId>("home");

  // Push a history entry while Studio is open so the Android/system back
  // gesture closes Studio instead of leaving the app.
  useEffect(() => {
    if (!studioOpen) return;
    history.pushState({ studio: true }, "");
    const onPop = () => setStudioOpen(false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [studioOpen]);

  const closeStudio = () => {
    // Triggers the popstate handler above, which flips studioOpen off.
    history.back();
  };

  const switchTab = (next: TabId) => {
    if (next === tab) return;
    const outgoing = panelRefs.current[tab];
    if (outgoing) scrollByTab.current[tab] = outgoing.scrollTop;
    setTab(next);
  };

  // Restore the destination panel's scroll position after a tab switch.
  // Each tab panel is its own scroll container (see shell.css).
  useLayoutEffect(() => {
    const prev = previousTab.current;
    if (prev !== tab) {
      const outgoing = panelRefs.current[prev];
      if (outgoing) scrollByTab.current[prev] = outgoing.scrollTop;
      previousTab.current = tab;
    }
    const incoming = panelRefs.current[tab];
    if (incoming) incoming.scrollTop = scrollByTab.current[tab] ?? 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  return (
    <div className={`app-shell${studioOpen ? " has-studio" : ""}`}>
      <div className="aurora" aria-hidden="true">
        <span className="blob blob-1" />
        <span className="blob blob-2" />
        <span className="blob blob-3" />
      </div>

      {/* Keep-alive panels: inactive destinations stay mounted (hidden)
          so their state (mock edits, filters, scroll) survives tab
          switches AND excursions into Studio. */}
      <div className="tab-panel" hidden={studioOpen || tab !== "home"} ref={(el) => { panelRefs.current.home = el; }}>
        <ErrorBoundary label="Home">
          <HomeScreen />
        </ErrorBoundary>
      </div>
      <div className="tab-panel" hidden={studioOpen || tab !== "activity"} ref={(el) => { panelRefs.current.activity = el; }}>
        <ErrorBoundary label="Activity">
          <ActivityScreen key={prefs.sampleData ? "sample" : "personal"} sampleData={prefs.sampleData} />
        </ErrorBoundary>
      </div>
      <div className="tab-panel" hidden={studioOpen || tab !== "goals"} ref={(el) => { panelRefs.current.goals = el; }}>
        <ErrorBoundary label="Goals">
          <GoalsScreen key={prefs.sampleData ? "sample" : "personal"} sampleData={prefs.sampleData} />
        </ErrorBoundary>
      </div>
      <div className="tab-panel" hidden={studioOpen || tab !== "insights"} ref={(el) => { panelRefs.current.insights = el; }}>
        <ErrorBoundary label="Insights">
          <InsightsScreen />
        </ErrorBoundary>
      </div>
      <div className="tab-panel" hidden={studioOpen || tab !== "you"} ref={(el) => { panelRefs.current.you = el; }}>
        <ErrorBoundary label="You">
          <YouScreen onOpenStudio={() => setStudioOpen(true)} />
        </ErrorBoundary>
      </div>

      {studioOpen && (
        <ErrorBoundary label="CashDrift Studio">
          <StudioScreen onClose={closeStudio} />
        </ErrorBoundary>
      )}

      {!studioOpen && (
        <nav className="bottom-nav" aria-label="Primary">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-item${tab === id ? " is-active" : ""}`}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => switchTab(id)}
            >
              <span className="nav-indicator">
                <Icon size={22} />
              </span>
              <span className="nav-label">{label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
