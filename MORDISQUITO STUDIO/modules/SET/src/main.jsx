import React, { Component, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "../../../design-system/tokens.css";
import "../../../design-system/components.css";
import "./fonts.css";
import "./styles.css";

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("SET no pudo continuar", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="fatal-error" role="alert">
        <div className="fatal-error-mark" aria-hidden="true"><i /><i /></div>
        <p>El Mordisquito Films</p>
        <h1>SET no ha podido continuar</h1>
        <span>Recarga SET para recuperar el último guardado disponible. Los cambios que aún no se habían guardado pueden perderse.</span>
        <button type="button" onClick={() => window.location.reload()}>Recargar SET</button>
      </main>
    );
  }
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </StrictMode>,
);
