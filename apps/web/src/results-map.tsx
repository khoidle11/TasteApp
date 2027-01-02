import { useEffect, useRef, useState } from "react";
import type { RankingInput, RankingResponse } from "@tasteapp/contracts";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";

type Area = RankingInput["area"];
type MapArea = Extract<Area, { viewport: unknown }>;
type Results = Extract<RankingResponse, { status: "results" }>;

export function watchViewport(search: (area: MapArea) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
  };
  const wrap = (x: number) => (x >= -180 && x <= 180 ? x : x - 360 * Math.floor((x + 180) / 360));
  return {
    cancel,
    move(bounds: MapArea["viewport"]) {
      cancel();
      timer = setTimeout(() => {
        search({ viewport: { ...bounds, west: wrap(bounds.west), east: wrap(bounds.east) } });
      }, 300);
    }
  };
}

function drawPlaces(L: typeof Leaflet, group: Leaflet.LayerGroup, result: Results) {
  group.clearLayers();
  for (const place of [...result.ranked, ...result.unranked]) {
    const label = document.createElement("span");
    label.textContent = place.restaurant + " · " + place.location;
    L.circleMarker([place.point.latitude, place.point.longitude], {
      radius: 8,
      color: "#fff",
      weight: 3,
      fillColor: "#b83d37",
      fillOpacity: 1
    })
      .bindTooltip(label)
      .addTo(group);
  }
}

export function ResultsMap({
  result,
  area,
  onArea
}: {
  result: Results;
  area: Area;
  onArea: (area: MapArea) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const initial = useRef({ area, result });
  const latest = useRef(onArea);
  const [layers, setLayers] = useState<{ L: typeof Leaflet; group: Leaflet.LayerGroup }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    latest.current = onArea;
  }, [onArea]);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let map: Leaflet.Map | undefined;
    let observer: ResizeObserver | undefined;
    const watcher = watchViewport((next) => {
      latest.current(next);
    });
    void import("leaflet")
      .then((L) => {
        if (disposed) return;
        const { area, result } = initial.current;
        const view = L.map(el, {
          zoomControl: false,
          scrollWheelZoom: false,
          minZoom: 5,
          maxZoom: 16,
          worldCopyJump: true
        });
        map = view;
        view.attributionControl.setPrefix(false);
        if ("viewport" in area) {
          const { north, south, east, west } = area.viewport;
          view.fitBounds([
            [south, west],
            [north, east < west ? east + 360 : east]
          ]);
        } else {
          const { latitude, longitude } = result.origin;
          const bounds = L.latLngBounds([[latitude, longitude]]);
          for (const { point } of [...result.ranked, ...result.unranked])
            bounds.extend([point.latitude, point.longitude]);
          view.fitBounds(bounds, { padding: [22, 22], maxZoom: 12 });
        }
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          referrerPolicy: "origin",
          updateWhenIdle: true,
          keepBuffer: 0
        })
          .on("tileerror", () => {
            setFailed(true);
          })
          .on("tileload", () => {
            setFailed(false);
          })
          .addTo(view);
        setLayers({ L, group: L.layerGroup().addTo(view) });
        view.on("movestart", watcher.cancel);
        view.on("moveend", () => {
          const b = view.getBounds();
          watcher.move({
            north: b.getNorth(),
            south: b.getSouth(),
            west: b.getWest(),
            east: b.getEast()
          });
        });
        observer = new ResizeObserver(() => {
          view.invalidateSize();
        });
        observer.observe(el);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      observer?.disconnect();
      map?.remove();
      watcher.cancel();
    };
  }, []);
  useEffect(() => {
    if (layers) drawPlaces(layers.L, layers.group, result);
  }, [layers, result]);
  return (
    <div className="dish-map">
      <div ref={host} role="region" aria-label="Map of places serving this dish" />
      {failed && <p role="status">Map unavailable. You can still search by location.</p>}
    </div>
  );
}
