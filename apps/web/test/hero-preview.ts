import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { findDemoCard, MvpExperiencePage } from "../src/mvp-experience";

const params = new URLSearchParams(location.search);
const example = findDemoCard("restaurant-dish-kizuki-ramen");
const root = document.getElementById("root");
if (!root || !example) throw new Error("Missing fixture");

const dumplings = params.has("dumplings");
const canonicalDishSlug = dumplings ? "dumplings" : example.canonicalDishSlug;
const base = `./fixtures/dish-${canonicalDishSlug}-hero-v1`;
if (params.has("dark")) document.body.classList.add("dark");

createRoot(root).render(
  createElement(MvpExperiencePage, {
    page: params.has("ranking") ? "ranking" : params.has("home") ? "home" : "detail",
    heroAsset: params.has("missing")
      ? undefined
      : {
          base,
          canonicalDishSlug,
          alt: dumplings
            ? "Five golden dumplings with sesame and scallions"
            : "Spicy tonkotsu ramen with chashu, egg and chili oil"
        },
    detailCard: {
      ...example,
      canonicalDishSlug,
      hasAsset: !params.has("missing"),
      name: dumplings ? "Pan-fried dumplings" : example.name,
      highlights: dumplings ? ["Crisp edges", "Tender filling"] : example.highlights
    }
  })
);
