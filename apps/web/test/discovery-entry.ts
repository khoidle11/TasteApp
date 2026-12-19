import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Discovery } from "./discovery";
const target = document.getElementById("root");
if (target && import.meta.env.DEV)
  createRoot(target).render(
    createElement(Discovery, {
      scene: new URLSearchParams(location.search).get("scene") ?? "search"
    })
  );
