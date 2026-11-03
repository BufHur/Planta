import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

const root = document.getElementById("root");
root.dataset.mounted = "1";
createRoot(root).render(<App />);
