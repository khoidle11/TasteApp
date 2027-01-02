"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  RankingResponseSchema,
  type RankingInput,
  type RankingResponse,
  type CanonicalDish
} from "@tasteapp/contracts";
import { requestArea } from "./request-area";
import { ResultsMap } from "./results-map";

type Results = Extract<RankingResponse, { status: "results" }>;
type Area = RankingInput["area"];

// Keep only the active area and mode across client-side dish changes.
let sessionArea: Pick<RankingInput, "area" | "origin"> | undefined;
let sessionConvenience = false;
let choseManualEntry = false;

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

export function rankingUpdate(
  next: RankingInput,
  response: RankingResponse,
  previous: RankingResponse | null
) {
  if ("viewport" in next.area && response.status !== "results" && previous?.status === "results") {
    return { retain: true, retry: next };
  }
  return { retain: false, retry: null };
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
  const [retry, setRetry] = useState<RankingInput | null>(null);
  const lastResult = useRef<RankingResponse | null>(null);
  const [prompt, setPrompt] = useState(true);
  const popup = useRef<HTMLDialogElement>(null);
  const [selection, setSelection] = useState(0);
  const [query, setQuery] = useState("");
  const [denied, setDenied] = useState(false);
  const active = useRef<AbortController | null>(null);
  const field = useRef<HTMLInputElement>(null);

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
      const update = rankingUpdate(next, response, lastResult.current);
      setRetry(update.retry);
      if (update.retain) {
        setPending(false);
        return;
      }
      lastResult.current = response;
      if (response.status === "results") sessionArea = { area: next.area, origin: next.origin };
      setInput(next);
      setResult(response);
      setPending(false);
      if (response.status === "results" && !("viewport" in next.area)) {
        setQuery("");
        setSelection((previous) => previous + 1);
      }
    },
    [start]
  );
  useEffect(() => {
    const dialog = popup.current;
    if (sessionArea || choseManualEntry) {
      setPrompt(false);
      if (sessionArea) void search({ canonicalDishId: dish.id, ...sessionArea });
    } else dialog?.showModal();
    return () => {
      active.current?.abort();
      dialog?.close();
    };
  }, [dish.id, search]);
  useEffect(() => {
    if (!prompt && !pending && !result) field.current?.focus();
  }, [prompt, pending, result]);
  function manualEntry() {
    choseManualEntry = true;
    popup.current?.close();
    setPrompt(false);
  }
  function select(area: Area) {
    void search({ canonicalDishId: dish.id, area });
  }
  async function locate() {
    popup.current?.close();
    setPrompt(false);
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
      choseManualEntry = true;
      setDenied(true);
    }
  }
  const ready = result?.status === "results" && input;
  const label = ready ? ("point" in ready.area ? "Near me" : result.label) : "Choose an area";
  return (
    <section className="discovery-page">
      <h1>{dish.name}</h1>
      {prompt && (
        <>
          <div className="location-loading" aria-busy="true" aria-label="Loading places">
            <span />
            <span />
            <span />
          </div>
          <dialog
            className="location-dialog"
            ref={popup}
            aria-labelledby="location-title"
            aria-describedby="location-reason"
            onCancel={manualEntry}
          >
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <h2 id="location-title">Use your location?</h2>
            <p id="location-reason">
              See who serves this dish nearby. You can change the area anytime.
            </p>
            <button type="button" className="button button-primary" onClick={() => void locate()}>
              Use my location
            </button>
            <button type="button" className="button button-quiet" onClick={manualEntry}>
              Enter an area instead
            </button>
          </dialog>
        </>
      )}
      {!prompt && (
        <form
          className="area-search"
          onSubmit={(event) => {
            event.preventDefault();
            if (query.trim()) select({ query: query.trim() });
          }}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <input
            name="area"
            ref={field}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder={label}
            aria-label={"Change area · " + label}
            enterKeyHint="search"
            autoComplete="off"
            maxLength={100}
          />
          {query.trim() ? (
            <button type="submit" aria-label="Search location">
              →
            </button>
          ) : (
            !pending && (
              <button
                type="button"
                aria-label="Use my location"
                disabled={pending}
                onClick={() => void locate()}
              >
                <svg
                  aria-hidden="true"
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="7" />
                  <circle cx="12" cy="12" r="2" />
                  <path d="M12 1v4m0 14v4M1 12h4m14 0h4" />
                </svg>
              </button>
            )
          )}
        </form>
      )}
      <div role="status" className={ready ? "sr-only" : "area-status"}>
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
      {retry && (
        <div role="status" className="area-status">
          Couldn’t refresh this area. Previous results are still shown.{" "}
          <button className="text-link" disabled={pending} onClick={() => void search(retry)}>
            Try again
          </button>
        </div>
      )}
      {result?.status === "results" && input ? (
        <>
          <RankingResults
            key={selection}

            result={result}
            input={input}
            search={search}
            pending={pending}
            missingPlaceEnabled={missingPlaceEnabled}
          />
        </>
      ) : (
        <>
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
          {result?.status === "unavailable" && input && (
            <button className="text-link" disabled={pending} onClick={() => void search(input)}>
              Try again
            </button>
          )}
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
  const [map, setMap] = useState(false);
  const ordered = convenience
    ? [...result.ranked].sort((a, b) => a.miles - b.miles)
    : result.ranked;
  const all: (Results["ranked"][number] | Results["unranked"][number])[] = [
    ...ordered,
    ...(convenience ? [...result.unranked].sort((a, b) => a.miles - b.miles) : result.unranked)
  ];
  const rows = all.slice(page * 10, page * 10 + 10);
  return (
    <>
      <div className="dish-toolbar">
        <label>
          <span className="sr-only">Sort places</span>
          <select
            value={convenience ? "distance" : "quality"}
            onChange={(event) => {
              setPage(0);
              sessionConvenience = event.target.value === "distance";
              setConvenience(sessionConvenience);
            }}
          >
            <option value="quality">Food Quality</option>
            <option value="distance">Nearest first</option>
          </select>
        </label>
        <button
          aria-expanded={map}
          onClick={() => {
            setMap(!map);
          }}
        >
          {map ? "List" : "Map"}
        </button>
      </div>
      {map && (
        <ResultsMap
          result={result}
          area={input.area}
          onArea={(area) => {
            setPage(0);
            void search({ ...input, area, origin: undefined });
          }}
        />
      )}
      {input.menuItem && (
        <button
          className="text-link"
          disabled={pending}
          onClick={() => {
            setPage(0);
            void search({ ...input, menuItem: undefined });
          }}
        >
          Clear filters
        </button>
      )}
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
            <h3>{item.restaurant}</h3>
            <p>
              {item.name} · {item.location}
            </p>
            {"rank" in item ? (
              <>
                {convenience && (
                  <strong>
                    Nearest #{page * 10 + index + 1} · {item.miles.toFixed(1)} mi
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
            {(!convenience || !("rank" in item)) && <p>About {item.miles.toFixed(1)} mi</p>}
          </article>
        ))}
      </div>
      <p className="ranking-note">
        Distances are approximate. Food Quality rankings account for review count.
      </p>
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
