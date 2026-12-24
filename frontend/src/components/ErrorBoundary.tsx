"use client";

import { Component, type ReactNode } from "react";
import { ErrorPage } from "@/components/ErrorPage";
import { reportError } from "@/lib/errorReporting";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/** Top-level error boundary — catches render errors in the component tree
 *  and shows a fallback UI instead of a blank white screen.
 *  Iteration 2: adds resilience to the dashboard layout. */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    reportError(error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? <ErrorPage />;
    }

    return this.props.children;
  }
}
