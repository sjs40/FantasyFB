"use client";

import { Component, type ReactNode } from "react";

interface Props {
  title: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Keeps one failing panel from taking down the draft board.
 *
 * This page gets used live, once a year, under a 60-second pick clock. A crash
 * in a nice-to-have panel must degrade to a message, never to a white screen.
 * React error boundaries require a class component — there is no hook form.
 */
export class PanelBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (error) {
      return (
        <section className="rounded-xl border border-amber-900/60 bg-amber-950/30 p-5">
          <h2 className="text-sm font-semibold text-amber-200">
            {this.props.title} unavailable
          </h2>
          <p className="mt-1 text-xs text-amber-200/70">
            This panel hit an error and was skipped so the rest of the board keeps
            working.
          </p>
          <p className="mt-2 font-mono text-xs break-all text-amber-200/50">
            {error.message}
          </p>
        </section>
      );
    }
    return this.props.children;
  }
}
