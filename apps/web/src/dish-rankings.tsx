"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  RankingResponseSchema,
  type RankingInput,
  type RankingResponse,
  type CanonicalDish
} from "@tasteapp/contracts";
import { requestArea } from "./request-area";
import { ResultsMap, mapSearch } from "./results-map";
import { OriginMap } from "./origin-map";

type Results = Extract<RankingResponse, { status: "results" }>;
type Area = RankingInput["area"];

// Keep only the active area and mode across client-side dish changes.
let sessionArea: Pick<RankingInput, "area" | "origin"> | undefined;
let sessionConvenience = false;

export async function loadRankings(
  input: RankingInput,
  signal: AbortSignal
): Promise<RankingResponse> {
  try {
    const response = await fetch("/dishes/area", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal
    });
    return RankingResponseSchema.parse(await response.json());
  } catch {
    return { status: "unavailable" };
  }
}

export function DishRankings({
  dish,
  missingPlaceEnabled = false
}: {
  dish: CanonicalDish;
  missingPlaceEnabled?: boolean;
}) {
  const [result, setResult] = useState<RankingResponse | null>(null);
  const [input, setInput] = useState<RankingInput | null>(null);
  const [pending, setPending] = useState(false);
  const [manual, setManual] = useState(false);
  const [denied, setDenied] = useState(false);
  const active = useRef<AbortController | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (manual) field.current?.focus();
    if (result?.status === "results") change.current?.focus();
  }, [manual, result]);

  const start = useCallback(() => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setDenied(false);
    return controller;
  }, []);
  const search = useCallback(
    async (next: RankingInput, controller = start()) => {
      const response = await loadRankings(next, controller.signal);
      if (controller.signal.aborted) return;
      if (response.status === "results") sessionArea = { area: next.area, origin: next.origin };
      setInput(next);
      setResult(response);
      setPending(false);
      setManual(response.status === "invalid" || response.status === "unsupported");
    },
    [start]
  );
  useEffect(() => {
    if (sessionArea) void search({ canonicalDishId: dish.id, ...sessionArea });
    return () => active.current?.abort();
  }, [dish.id, search]);
  function select(area: Area) {
    void search({ canonicalDishId: dish.id, area });
  }
  async function locate() {
    const controller = start();
    setResult(null);
    const point = await requestArea(
      navigator.geolocation,
      ({ point }) => Promise.resolve(point),
      controller.signal
    );
    if (controller.signal.aborted) return;
    if (point) await search({ canonicalDishId: dish.id, area: { point } }, controller);
    else {
      setPending(false);
      setManual(true);
      setDenied(true);
    }
  }
  function changeArea() {
    sessionArea = undefined;
    active.current?.abort();
    setPending(false);
    setInput(null);
    setResult(null);
    setManual(true);
    setDenied(false);
  }

  return (
    <section className="page-section stack-list">
      <h1>{dish.name}</h1>
      <div role="status">
        {pending
          ? "Finding places…"
          : denied
            ? "Location unavailable. Choose an area instead."
            : result?.status === "invalid"
              ? "Enter a ZIP code, city, county or state."
              : result?.status === "unsupported"
                ? "This ZIP code has no available boundary. Try a nearby city or county."
                : result?.status === "unavailable"
                  ? "Area search is temporarily unavailable. Try again."
                  : result?.status === "missingCenter"
                    ? "We couldn’t find a center for " + result.label + ". Choose another area."
                    : null}
      </div>
      {result?.status === "results" && input ? (
        <>
          <div className="filter-row">
            <strong>{result.label}</strong>
            <button className="button button-secondary" ref={change} onClick={changeArea}>
              Change area
            </button>
          </div>
          <RankingResults
            result={result}
            input={input}
            search={search}
            pending={pending}
            missingPlaceEnabled={missingPlaceEnabled}
          />
        </>
      ) : (
        <>
          {!manual && !result && !pending && (
            <p>
              Use your location for places within 10 miles. TasteApp uses your coordinates for this
              search only.
            </p>
          )}
          {result?.status === "ambiguous" && (
            <div className="stack-list">
              <h2>Which area?</h2>
              {result.candidates.map((candidate) => (
                <button
                  key={candidate.id}
                  disabled={pending}
                  className="button button-secondary"
                  onClick={() => {
                    select({ candidateId: candidate.id, providerId: result.providerId });
                  }}
                >
                  {candidate.label}
                </button>
              ))}
            </div>
          )}
          {manual && (
            <form
              className="stack-list"
              onSubmit={(event) => {
                event.preventDefault();
                const query = new FormData(event.currentTarget).get("area");
                if (typeof query === "string") select({ query });
              }}
            >
              <label>
                Choose an area
                <input
                  className="wizard-input"
                  ref={field}
                  name="area"
                  type="text"
                  autoComplete="off"
                  required
                  maxLength={100}
                />
              </label>
              <button className="button button-primary" disabled={pending}>
                Find places
              </button>
            </form>
          )}
          <div className="filter-row">
            {!manual && (
              <button className="button button-secondary" onClick={changeArea}>
                Choose an area
              </button>
            )}
            {result?.status === "unavailable" && input && (
              <button
                className="button button-secondary"
                disabled={pending}
                onClick={() => void search(input)}
              >
                Try again
              </button>
            )}
            <button
              className="button button-primary"
              disabled={pending}
              onClick={() => void locate()}
            >
              Use device location
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function RankingResults({
  result,
  input,
  search,
  missingPlaceEnabled = false,
  pending
}: {
  result: Results;
  input: RankingInput;
  search: (input: RankingInput) => Promise<void>;
  pending: boolean;
  missingPlaceEnabled?: boolean;
}) {
  const [convenience, setConvenience] = useState(sessionConvenience);
  const [page, setPage] = useState(0);
  const [map, setMap] = useState<"results" | "distance" | null>(null);
  const [draft, setDraft] = useState<Results["origin"] | null>(null);
  const applied = "point" in input.area ? input.area.point : result.origin;
  const preview = mapSearch(input, draft ?? applied);
  const [filter, setFilter] = useState(input.menuItem ?? "");
  const ordered = convenience
    ? [...result.ranked].sort((a, b) => a.miles - b.miles)
    : result.ranked;
  const all: (Results["ranked"][number] | Results["unranked"][number])[] = [
    ...ordered,
    ...(convenience ? [...result.unranked].sort((a, b) => a.miles - b.miles) : result.unranked)
  ];
  const rows = all.slice(page * 10, page * 10 + 10);
  function apply(next: RankingInput) {
    setPage(0);
    setMap(null);
    setDraft(null);
    void search(next);
  }
  return (
    <>
      <div className="filter-row">
        <label>
          Radius{" "}
          <select
            disabled={pending}
            value={"point" in input.area ? (input.area.miles ?? 10) : ""}
            onChange={(event) => {
              const miles = Number(event.target.value);
              apply({ ...input, area: { point: result.origin, miles }, origin: undefined });
            }}
          >
            <option value="" disabled>
              Choose miles
            </option>
            {[1, 2, 5, 10, 25, 50, 100].map((miles) => (
              <option key={miles} value={miles}>
                {miles} mi
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={pending}
          className="button button-secondary"
          aria-expanded={map === "results"}
          onClick={() => {
            setDraft(null);
            setMap(map === "results" ? null : "results");
          }}
        >
          {map === "results" ? "Hide results map" : "Show results map"}
        </button>
        <button
          disabled={pending}
          className="button button-secondary"
          aria-expanded={map === "distance"}
          onClick={() => {
            setMap(map === "distance" ? null : "distance");
          }}
        >
          Adjust distance on map
        </button>
        <button
          role="switch"
          aria-label="Convenience"
          aria-checked={convenience}
          className="button button-secondary"
          onClick={() => {
            setPage(0);
            sessionConvenience = !convenience;
            setConvenience(sessionConvenience);
          }}
        >
          Convenience {convenience ? "on" : "off"}
        </button>
      </div>
      {map === "results" && (
        <ResultsMap
          center={preview.area.point}
          applied={applied}
          miles={preview.area.miles}
          places={all}
          move={setDraft}
          search={() => {
            apply(preview);
          }}
          pending={pending}
        />
      )}
      {input.origin && (
        <button
          className="button button-quiet"
          disabled={pending}
          onClick={() => {
            apply({ ...input, origin: undefined });
          }}
        >
          Use area default
        </button>
      )}
      {map === "distance" && (
        <OriginMap
          origin={result.origin}
          places={all}
          onSelect={(origin) => {
            apply({ ...input, origin });
          }}
          disabled={pending}
        />
      )}
      <form
        className="filter-row"
        onSubmit={(event) => {
          event.preventDefault();
          apply({ ...input, menuItem: filter.trim() });
        }}
      >
        <label>
          Menu Item
          <input
            className="wizard-input"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
            }}
            maxLength={120}
          />
        </label>
        <button disabled={pending} className="button button-secondary">
          Apply filter
        </button>
        {input.menuItem && (
          <button
            disabled={pending}
            type="button"
            className="button button-quiet"
            onClick={() => {
              setFilter("");
              apply({ ...input, menuItem: undefined });
            }}
          >
            Clear filters
          </button>
        )}
      </form>
      <p>Distances are approximate. Food Quality rankings account for review count.</p>
      {result.incomplete && <p>Some places have no confirmed location and are excluded.</p>}
      {!all.length && (
        <div role="status">
          {input.menuItem ? (
            <p>No matching dishes. Clear filters to see more places.</p>
          ) : (
            <>
              <p>No places in this area.</p>
              {missingPlaceEnabled && (
                <a className="text-link" href="/suggest-place">
                  Suggest a missing place
                </a>
              )}
            </>
          )}
        </div>
      )}
      <div className="stack-list" aria-label="Ranked places">
        {rows.map((item, index) => (
          <article key={item.restaurantDishId + item.locationId} className="ranking-entry">
            {map === "results" && <small>Map marker {page * 10 + index + 1}</small>}
            {"rank" in item ? (
              <>
                {convenience && (
                  <strong>
                    Convenience #{page * 10 + index + 1} · {item.miles.toFixed(1)} mi
                  </strong>
                )}
                <p>
                  Food Quality #{item.rank} · {item.average.toFixed(1)} / 5 · {item.count}{" "}
                  {item.count === 1 ? "review" : "reviews"}
                </p>
              </>
            ) : (
              <strong>Not yet ranked</strong>
            )}
            <h3>{item.name}</h3>
            <p>
              {item.restaurant} · {item.location}
            </p>
            {(!convenience || !("rank" in item)) && <p>About {item.miles.toFixed(1)} mi</p>}
          </article>
        ))}
      </div>
      {all.length > 10 && (
        <div className="filter-row">
          <button
            className="button button-secondary"
            disabled={!page}
            onClick={() => {
              setPage(page - 1);
            }}
          >
            Previous page
          </button>
          <button
            className="button button-secondary"
            disabled={(page + 1) * 10 >= all.length}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            Next page
          </button>
        </div>
      )}
    </>
  );
}
