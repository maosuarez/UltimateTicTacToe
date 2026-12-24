import React from "react";
import ReactDOM from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import i18n from "./services/i18n";
import App from "./App";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import './styles/globals.css';
import '@ultimate-tricki/ui/screens.css';

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <I18nextProvider i18n={i18n}>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </I18nextProvider>
  </React.StrictMode>,
);
