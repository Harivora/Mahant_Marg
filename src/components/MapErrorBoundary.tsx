"use client";

import React from "react";

interface MapErrorBoundaryProps {
  /** Called once when the wrapped map fails to load or crashes while starting */
  onError: () => void;
  children: React.ReactNode;
}

/** Keeps a failing 3D map from taking the whole page down, so a lighter one or the 2D map can take over. */
export class MapErrorBoundary extends React.Component<MapErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[map] 3D view failed", error);
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
