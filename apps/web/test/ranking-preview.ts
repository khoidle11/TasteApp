import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { DishRankings } from "../src/dish-rankings";

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture");
const id = "00000000-0000-4000-8000-000000000001";
const origin = { latitude: 47.612, longitude: -122.335 };

// Synthetic data for the standalone preview. Never request the viewer's position.
Object.defineProperty(navigator, "geolocation", { value: undefined });
window.fetch = () =>
  Promise.resolve(
    Response.json({
      status: "results",
      label: "Seattle",
      origin,
      incomplete: false,
      unranked: [],
      ranked: ["Central Noodle House", "Miso Kitchen", "Ramen Corner"].map((restaurant, index) => ({
        restaurantDishId: id,
        locationId: "00000000-0000-4000-8000-00000000000" + String(index + 1),
        restaurant,
        location: ["Downtown", "Capitol Hill", "Belltown"][index],
        name: "Tonkotsu ramen",
        point: {
          latitude: 47.607 + index * 0.006,
          longitude: [-122.334, -122.32, -122.348][index]
        },
        miles: [0.4, 0.7, 0.8][index],
        rank: index + 1,
        count: [28, 19, 11][index],
        average: [4.7, 4.6, 4.5][index]
      }))
    })
  );
createRoot(root).render(
  createElement(DishRankings, {
    dish: { id, name: "Tonkotsu ramen", verificationState: "verified" }
  })
);
