import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  label: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Per-screen error boundary: if one destination crashes while rendering,
 * its panel shows a recoverable fallback while the rest of the app
 * (including navigation to other tabs) keeps working.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`CashDrift ${this.props.label} crashed:`, error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="error-fallback" role="alert">
          <h2>This screen hit a snag</h2>
          <p>
            {this.props.label} couldn't be displayed. Your saved preferences are safe —
            try reloading, or head to another tab from the bottom bar.
          </p>
          <button
            type="button"
            className="m3-btn m3-btn-filled"
            onClick={() => window.location.reload()}
          >
            Reload CashDrift
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
