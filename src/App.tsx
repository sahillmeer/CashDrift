import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NAV_ITEMS, type TabId } from "./app/navigation";
import { ActivityScreen } from "./screens/ActivityScreen";
import { GoalsScreen } from "./screens/GoalsScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { InsightsScreen } from "./screens/InsightsScreen";
import { StudioScreen } from "./screens/StudioScreen";
import { YouScreen } from "./screens/YouScreen";
import { ErrorBoundary } from "./ui/ErrorBoundary";

export default function App() {
  const [tab, setTab] = useState<TabId>("home");
  const [studioOpen, setStudioOpen] = useState(false);
  const scrollByTab = useRef<Partial<Record<TabId, number>>>({});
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
    scrollByTab.current[tab] = window.scrollY;
    setTab(next);
  };

  // Restore the destination's scroll position after a tab switch.
  useLayoutEffect(() => {
    const prev = previousTab.current;
    if (prev !== tab) {
      scrollByTab.current[prev] = window.scrollY;
      previousTab.current = tab;
    }
    window.scrollTo(0, scrollByTab.current[tab] ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  return (
    <div className="app-shell">
      <div className="aurora" aria-hidden="true">
        <span className="blob blob-1" />
        <span className="blob blob-2" />
        <span className="blob blob-3" />
      </div>

      {studioOpen ? (
        <ErrorBoundary label="CashDrift Studio">
          <StudioScreen onClose={closeStudio} />
        </ErrorBoundary>
      ) : (
        <>
          {/* Keep-alive panels: inactive destinations stay mounted so their
              state (mock edits, filters, scroll) survives tab switches. */}
          <div className="tab-panel" hidden={tab !== "home"}>
            <ErrorBoundary label="Home">
              <HomeScreen />
            </ErrorBoundary>
          </div>
          <div className="tab-panel" hidden={tab !== "activity"}>
            <ErrorBoundary label="Activity">
              <ActivityScreen />
            </ErrorBoundary>
          </div>
          <div className="tab-panel" hidden={tab !== "goals"}>
            <ErrorBoundary label="Goals">
              <GoalsScreen />
            </ErrorBoundary>
          </div>
          <div className="tab-panel" hidden={tab !== "insights"}>
            <ErrorBoundary label="Insights">
              <InsightsScreen />
            </ErrorBoundary>
          </div>
          <div className="tab-panel" hidden={tab !== "you"}>
            <ErrorBoundary label="You">
              <YouScreen onOpenStudio={() => setStudioOpen(true)} />
            </ErrorBoundary>
          </div>
        </>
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
