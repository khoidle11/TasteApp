import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Comparison, modes } from "./ramen";

const target = document.getElementById("root");
if (target && import.meta.env.DEV) {
  const root = createRoot(target);
  const mode =
    modes.find((name) => name === new URLSearchParams(location.search).get("mode")) ?? "Still";
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const show = () => {
    root.render(createElement(Comparison, { mode, reduced: preference.matches }));
  };
  preference.addEventListener("change", show);
  show();
}
