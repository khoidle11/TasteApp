import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Showcase } from "./showcase";

const root = document.getElementById("root");
if (root && import.meta.env.DEV) createRoot(root).render(createElement(Showcase));
