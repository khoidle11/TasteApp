import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { RankingResults } from "../src/dish-rankings";

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture");
const id = "00000000-0000-4000-8000-000000000001";
const point = { latitude: 40, longitude: -75 };
const label = "Within 10 miles";
createRoot(root).render(
  createElement(
    "section",
    { className: "page-section stack-list" },
    createElement("h1", null, "Tonkotsu ramen"),
    createElement("div", { role: "status" }),
    createElement(
      "div",
      { className: "filter-row" },
      createElement("strong", null, label),
      createElement(
        "button",
        { className: "button button-secondary", disabled: true },
        "Change area"
      )
    ),
    createElement(RankingResults, {
      input: { canonicalDishId: id, area: { point } },
      pending: false,
      search: () => Promise.resolve(),
      result: {
        status: "results",
        label,
        origin: point,
        incomplete: false,
        unranked: [],
        ranked: [
          {
            restaurantDishId: id,
            locationId: id,
            chainCandidate: true,
            name: "Tonkotsu ramen",
            restaurant: "Central Noodle House",
            location: "Market Street",
            point: { latitude: 40.026, longitude: -75 },
            miles: 1.8,
            rank: 1,
            count: 12,
            emerging: false,
            average: 4.6
          },
          {
            restaurantDishId: id,
            locationId: "00000000-0000-4000-8000-000000000002",
            name: "Tonkotsu ramen",
            restaurant: "Central Noodle House",
            chainCandidate: true,
            location: "West Street",
            point: { latitude: 40.01, longitude: -75 },
            miles: 0.7,
            rank: 2,
            count: 3,
            emerging: true,
            average: 4.1
          }
        ]
      }
    })
  )
);
