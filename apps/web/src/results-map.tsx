import type { RankingInput } from "@tasteapp/contracts";
import { useRef } from "react";

type Point = NonNullable<RankingInput["origin"]>;

export function ResultsMap({
  center,
  applied,
  miles,
  places,
  move,
  search,
  pending
}: {
  center: Point;
  applied: Point;
  miles: number;
  places: { point: Point; restaurant: string; location: string }[];
  move: (next: Point) => void;
  search: () => void;
  pending: boolean;
}) {
  const drag = useRef<{ x: number; y: number } | null>(null);
  const changed = center.latitude !== applied.latitude || center.longitude !== applied.longitude;
  // Local north-up preview. Exact membership is calculated by discovery.
  const height = (2.5 * miles) / 69;
  const width = height / Math.max(0.01, Math.cos((center.latitude * Math.PI) / 180));
  function pan(x: number, y: number) {
    move({
      latitude: Math.max(-90, Math.min(90, center.latitude - y * height)),
      longitude: ((center.longitude + x * width + 540) % 360) - 180
    });
  }
  const directions = [
    ["north", "↑", "ArrowUp", 0, -0.1],
    ["south", "↓", "ArrowDown", 0, 0.1],
    ["west", "←", "ArrowLeft", -0.1, 0],
    ["east", "→", "ArrowRight", 0.1, 0]
  ] as const;
  return (
    <section className="stack-list" aria-label="Results map">
      <p>
        Drag or use the arrow keys to move the center. The circle shows a {miles} mi radius. Numbers
        follow list order.
      </p>
      <button
        type="button"
        className="origin-map results-map"
        disabled={pending}
        aria-label="Pan results map with arrow keys"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onPointerMove={(e) => {
          if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const bounds = e.currentTarget.getBoundingClientRect();
          pan(
            (drag.current.x - e.clientX) / bounds.width,
            (drag.current.y - e.clientY) / bounds.height
          );
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onKeyDown={(e) => {
          const direction = directions.find(([, , key]) => key === e.key);
          if (!direction) return;
          e.preventDefault();
          pan(direction[3], direction[4]);
        }}
      >
        <span className="search-circle" />
        {places.map(({ point, restaurant, location }, index) => {
          const x = 50 + (100 * (((point.longitude - center.longitude + 540) % 360) - 180)) / width;
          const y = 50 - (100 * (point.latitude - center.latitude)) / height;
          if (x < 0 || x > 100 || y < 0 || y > 100) return null;
          return (
            <span
              className="place-pin"
              key={index}
              title={restaurant + " · " + location}
              style={{ left: String(x) + "%", top: String(y) + "%" }}
            >
              {index + 1}
            </span>
          );
        })}
      </button>
      <div className="filter-row">
        {directions.map(([name, arrow, , x, y]) => (
          <button
            key={name}
            className="button button-secondary"
            disabled={pending}
            aria-label={"Pan " + name}
            onClick={() => {
              pan(x, y);
            }}
          >
            {arrow}
          </button>
        ))}
      </div>
      <p role="status">
        {changed
          ? "Area changed. The list still shows previous results."
          : "Search within the circle to replace the active area."}
      </p>
      <div className="filter-row">
        <button className="button button-primary" disabled={pending} onClick={search}>
          Search this area
        </button>
        {changed && (
          <button
            className="button button-secondary"
            disabled={pending}
            onClick={() => {
              move(applied);
            }}
          >
            Reset map
          </button>
        )}
      </div>
    </section>
  );
}

export function mapSearch(input: RankingInput, point: Point) {
  const miles = "point" in input.area ? (input.area.miles ?? 10) : 10;
  return {
    canonicalDishId: input.canonicalDishId,
    menuItem: input.menuItem,
    area: { point, miles }
  };
}
