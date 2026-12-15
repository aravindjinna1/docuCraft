"use client";

import React from "react";

type Props = {
  children: React.ReactNode;
};

type State = {
  hasError: boolean;
  error?: Error;
};

export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    // eslint-disable-next-line no-console
    console.error("[ErrorBoundary]", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="view-card rounded-2xl p-4"
          style={{
            background: "var(--error-dim)",
            borderColor: "rgba(220, 38, 38, 0.24)",
            color: "var(--text-secondary)",
          }}
        >
          <div className="font-bold" style={{ color: "var(--error)" }}>App crashed</div>
          <div className="mt-2 text-xs" style={{ color: "var(--text-secondary)" }}>
            {this.state.error?.message ?? "Unknown error"}
          </div>
          <div className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
            Open the browser console for stack trace.
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

