import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "../../../design-system/tokens.css";
import "../../../design-system/components.css";
import "./fonts.css";
import "./styles.css";

const root = document.getElementById("root");
root.dataset.mounted = "1";
createRoot(root).render(<App />);
