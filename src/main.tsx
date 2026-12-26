import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-kr";
import "./styles.css";
import "./marketing.css";
import App from "./App";
import { LanguageProvider } from "./i18n";
import { StartProvider } from "./start";
import "./international.css";
import "./campaigns.css";
import "./visitor.css";
import "./sensory.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LanguageProvider>
      <StartProvider>
        <App />
      </StartProvider>
    </LanguageProvider>
  </React.StrictMode>,
);
