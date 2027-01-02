import { useState } from "react";
import type { RankingInput } from "@tasteapp/contracts";

type Point = NonNullable<RankingInput["origin"]>;
export function OriginMap({
  origin,
  places,
  onSelect,
  disabled
}: {
  origin: Point;
  places: { point: Point; restaurant: string }[];
  onSelect: (point: Point) => void;
  disabled: boolean;
}) {
  const [selected, setSelected] = useState(origin);
  const longitudeScale = Math.max(0.01, Math.cos((origin.latitude * Math.PI) / 180));
  const extent =
    places.reduce(
      (size, { point }) =>
        Math.max(
          size,
          Math.abs(point.latitude - origin.latitude),
          Math.abs(point.longitude - origin.longitude) * longitudeScale
        ),
      0.05
    ) * 1.1;
  function position(point: Point) {
    return {
      left:
        String(50 + (50 * (point.longitude - origin.longitude) * longitudeScale) / extent) + "%",
      top: String(50 - (50 * (point.latitude - origin.latitude)) / extent) + "%"
    };
  }
  function move(x: number, y: number) {
    setSelected({
      latitude: Math.max(-90, Math.min(90, origin.latitude + (1 - 2 * y) * extent)),
      longitude: Math.max(
        -180,
        Math.min(180, origin.longitude + ((2 * x - 1) * extent) / longitudeScale)
      )
    });
  }
  return (
    <div className="stack-list">
      <p>Pick a point on the map or use the arrow keys. Dots show places in your results.</p>
      <button
        type="button"
        className="origin-map"
        aria-label="Choose a distance origin on the map"
        disabled={disabled}
        onClick={(event) => {
          if (event.detail === 0) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          move(
            (event.clientX - bounds.left) / bounds.width,
            (event.clientY - bounds.top) / bounds.height
          );
        }}
        onKeyDown={(event) => {
          const offsets: Record<string, number[]> = {
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0]
          };
          const offset = offsets[event.key];
          if (!offset) return;
          event.preventDefault();
          const x = 0.5 + ((selected.longitude - origin.longitude) * longitudeScale) / (2 * extent);
          const y = 0.5 - (selected.latitude - origin.latitude) / (2 * extent);
          move(
            Math.max(0, Math.min(1, x + (offset[0] ?? 0) / 50)),
            Math.max(0, Math.min(1, y + (offset[1] ?? 0) / 50))
          );
        }}
      >
        {places.map(({ point, restaurant }, index) => (
          <span key={index} title={restaurant} style={position(point)} />
        ))}
        <span className="map-origin" style={position(selected)} />
      </button>
      <button
        className="button button-primary"
        disabled={disabled}
        onClick={() => {
          onSelect(selected);
        }}
      >
        Measure from this point
      </button>
    </div>
  );
}
