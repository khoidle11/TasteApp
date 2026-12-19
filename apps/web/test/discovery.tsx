import { Bowl } from "./ramen";
import { SignInGate } from "../src/dish-actions";
import { entries, resolveArea, implicitOrigin } from "./examples";
import { useState, useRef, type ReactNode } from "react";
import { SearchField, FilterChip } from "../src/search-controls";
const dishes = ["Tonkotsu ramen", "Miso ramen"];
function Button({
  children,
  onClick,
  primary = false
}: {
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      className={"button button-" + (primary ? "primary" : "secondary")}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function Suggestion({ place = false, name = "" }: { place?: boolean; name?: string }) {
  const [sent, send] = useState(false);
  return (
    <details open>
      <summary>Suggest a missing {place ? "place" : "dish"}</summary>
      {sent ? (
        <p role="status">Preview · Suggestion ready for review</p>
      ) : (
        <form
          className="stack-list"
          onSubmit={(event) => {
            event.preventDefault();
            send(true);
          }}
        >
          <label>
            {place ? "Place" : "Dish"} name
            <input required pattern=".*\S.*" defaultValue={name} />
          </label>
          {place ? (
            <label>
              Location or Food Truck stop description
              <input required pattern=".*\S.*" />
            </label>
          ) : (
            <label>
              Description (optional)
              <textarea />
            </label>
          )}
          <button className="button button-primary">Preview submission</button>
        </form>
      )}
    </details>
  );
}
export function Discovery({ scene }: { scene: string }) {
  const [query, search] = useState(scene === "missing" ? "Laksa" : "ramen");
  const [dish, choose] = useState(["missing", "search"].includes(scene) ? "" : "Tonkotsu ramen");
  const [area, setArea] = useState(
    ["area", "search", "missing"].includes(scene) ? "" : scene === "empty" ? "98199" : "King County"
  );
  const [areaText, typeArea] = useState("");
  const [invalid, showError] = useState(false);
  const [radius, setRadius] = useState(0);
  const [location, setLocation] = useState(scene.startsWith("convenience") ? "Fremont" : "");
  const [convenience, setMode] = useState(scene.startsWith("convenience"));
  const [prompt, ask] = useState(scene === "origin");
  const [editing, edit] = useState(!area);
  const origin = implicitOrigin(area) || location;
  const [filters, filter] = useState(
    scene === "filtered"
      ? ["$$", "Vegetarian", "Open now"]
      : scene === "filters"
        ? ["Vegetarian", "Open now"]
        : []
  );
  const [map, showMap] = useState(["map", "changed"].includes(scene));
  const [view, pan] = useState(scene === "changed" ? "Ballard" : "Fremont");
  const [changed, move] = useState(scene === "changed");
  const [signedIn, login] = useState(false);
  const [action, act] = useState(scene === "signin" ? "Save · Menya Musashi" : "");
  const [page, go] = useState(scene.endsWith("2") ? 1 : 0);
  const results = useRef<HTMLDivElement>(null);
  function jump(value: number) {
    go(value);
    results.current?.scrollTo(0, 0);
  }
  const start = useRef(0);
  const rows = entries(area, origin, convenience, filters, dish);
  function shift() {
    pan(view === "Ballard" ? "Fremont" : "Ballard");
    move(true);
  }

  function apply(value: string) {
    jump(0);
    move(false);
    showMap(value.startsWith("Map"));
    setArea(value);
    edit(false);
    ask(false);
    if (convenience && !location && !implicitOrigin(value) && !value.endsWith(" mi radius")) {
      ask(true);
      setMode(false);
    }
  }
  const matches = dishes.filter((item) => item.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <main className={dish && !editing ? "stack-list discovery browsing" : "stack-list discovery"}>
      <p className="eyebrow">TasteApp · Sample scores</p>
      {!dish ? (
        <>
          <h1>Find your dish</h1>
          <figure style={{ margin: "0 auto", width: "min(78%,260px)", textAlign: "center" }}>
            <Bowl angle={0} />
            <figcaption>Dish illustration</figcaption>
          </figure>
          <SearchField value={query} onChange={search} />
          {matches.length ? (
            matches.map((item) => (
              <Button
                key={item}
                onClick={() => {
                  choose(item);
                  filter([]);
                  jump(0);
                  act("");
                  edit(!area);
                }}
              >
                {item}
              </Button>
            ))
          ) : (
            <>
              <h2>No dishes found</h2>
              <Suggestion key={query} name={query} />
            </>
          )}
        </>
      ) : (
        <>
          <Button
            onClick={() => {
              choose("");
              act("");
            }}
          >
            Back to dishes
          </Button>
          <header className="dish-title">
            <h1>{dish}</h1>
            <div>
              <Bowl angle={20} />
              <small>Dish illustration</small>
            </div>
          </header>
          {editing ? (
            <>
              <h2>Choose an area</h2>
              <form
                className="stack-list"
                onSubmit={(event) => {
                  event.preventDefault();
                  const resolved = resolveArea(areaText);
                  if (!resolved || (radius && !implicitOrigin(resolved) && !location)) {
                    showError(true);
                    return;
                  }
                  if (radius) {
                    setLocation(implicitOrigin(resolved) || location);
                    apply(String(radius) + " mi radius");
                  } else apply(resolved);
                }}
              >
                <label>
                  Where are you looking?
                  <input
                    type="text"
                    autoComplete="off"
                    value={areaText}
                    aria-invalid={invalid}
                    onChange={(e) => {
                      typeArea(e.target.value);
                      showError(false);
                    }}
                  />
                </label>
                {invalid && (
                  <p role="alert">
                    {resolveArea(areaText) && radius
                      ? "Please enter a city or ZIP code to measure distance."
                      : "Sorry, please enter a valid ZIP code, city, county or state."}
                  </p>
                )}
                <label>
                  Distance
                  <select
                    value={radius}
                    onChange={(e) => {
                      setRadius(Number(e.target.value));
                      showError(false);
                    }}
                  >
                    <option value="0">Whole area</option>
                    {[1, 2, 5, 10, 25, 50].map((m) => (
                      <option key={m} value={m}>
                        {m} mi
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button button-primary">Find dishes</button>
              </form>
            </>
          ) : (
            <>
              <div className="chip-row">
                <strong>{area}</strong>
                <Button
                  onClick={() => {
                    typeArea(
                      area.endsWith(" mi radius") ? origin : area.startsWith("Map") ? "" : area
                    );
                    setRadius(area.endsWith(" mi radius") ? Number.parseInt(area, 10) : 0);
                    showError(false);
                    edit(true);
                  }}
                >
                  Change area
                </Button>
              </div>
              <div className="distance-tools">
                {origin && origin !== area && <p className="measure">Distance from {origin}</p>}
                <button
                  className="convenience"
                  role="switch"
                  aria-label="Convenience"
                  aria-checked={convenience}
                  aria-describedby={prompt ? "origin-prompt" : undefined}
                  type="button"
                  onClick={() => {
                    if (convenience || origin) {
                      jump(0);
                      setMode(!convenience);
                      ask(false);
                    } else ask(!prompt);
                  }}
                >
                  Convenience
                  <span aria-hidden="true" />
                </button>
              </div>
              {prompt && (
                <>
                  <h2 id="origin-prompt" role="status">
                    Where should we measure distance from?
                  </h2>
                  {map ? (
                    <p>Pan the map, then choose where to measure from.</p>
                  ) : (
                    <Button
                      onClick={() => {
                        showMap(true);
                      }}
                    >
                      Choose on map
                    </Button>
                  )}
                </>
              )}
              <div className="result-tools">
                {" "}
                <div className="chip-row">
                  <FilterChip
                    label="List"
                    selected={!map}
                    onToggle={() => {
                      showMap(false);
                    }}
                  />
                  <FilterChip
                    label="Map"
                    selected={map}
                    onToggle={() => {
                      showMap(true);
                    }}
                  />
                </div>
                <details open={filters.length > 0}>
                  <summary>Filters · {filters.length}</summary>
                  <div className="chip-row">
                    {["$$", "Vegetarian", "Open now"].map((label) => (
                      <FilterChip
                        key={label}
                        label={label === "$$" ? "Price · $$" : label}
                        selected={filters.includes(label)}
                        onToggle={() => {
                          jump(0);
                          filter(
                            filters.includes(label)
                              ? filters.filter((item) => item !== label)
                              : [...filters, label]
                          );
                        }}
                      />
                    ))}
                  </div>
                </details>
              </div>{" "}
              {map && (
                <>
                  <div
                    className="map"
                    onPointerDown={(event) => {
                      start.current = event.clientX;
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerUp={(event) => {
                      if (Math.abs(event.clientX - start.current) > 24) shift();
                    }}
                  >
                    <strong>{view} · Sample map</strong>
                    {rows
                      .filter((row) => row.place === view)
                      .map((row) => (
                        <span key={row.name}>{row.name}</span>
                      ))}
                  </div>
                  <Button onClick={shift}>
                    Pan to {view === "Fremont" ? "Ballard" : "Fremont"}
                  </Button>
                  {changed && !implicitOrigin(area) && !area.endsWith(" mi radius") && (
                    <Button
                      onClick={() => {
                        setLocation(view);
                        jump(0);
                        if (prompt) setMode(true);
                        ask(false);
                      }}
                    >
                      Measure from this point
                    </Button>
                  )}
                  {changed && <p role="status">Area changed · Showing {area} results</p>}
                  <Button
                    primary
                    onClick={() => {
                      apply("Map · " + view);
                    }}
                  >
                    Search this area
                  </Button>
                </>
              )}
              {!rows.length && entries(area, origin, convenience, [], dish).length ? (
                <>
                  <h2>No matching dishes</h2>
                  <p className="state-note">Some places are still filling in the blanks 🍜</p>
                  <Button
                    primary
                    onClick={() => {
                      filter([]);
                      jump(0);
                    }}
                  >
                    Clear filters
                  </Button>
                </>
              ) : !rows.length ? (
                <>
                  <h2>No places in this area</h2>
                  <Suggestion place />
                </>
              ) : (
                <>
                  <div
                    className="results"
                    aria-label="Ranked places"
                    role="region"
                    tabIndex={0}
                    ref={results}
                  >
                    {rows.slice(page * 4, page * 4 + 4).map((row, i) => (
                      <div key={row.name}>
                        {!row.count && <h2>Not yet ranked</h2>}
                        <article className="result-line">
                          <strong>
                            {row.name} · {row.place}
                          </strong>
                          {row.quality && (
                            <div className="rank-summary">
                              {convenience && row.miles !== undefined && (
                                <strong>
                                  Convenience #{page * 4 + i + 1} · {row.miles} mi
                                </strong>
                              )}
                              <strong
                                className={
                                  convenience && row.miles !== undefined ? "secondary-rank" : ""
                                }
                              >
                                Food Quality #{row.quality} · {row.score} / 5
                              </strong>
                            </div>
                          )}
                          <p>
                            {row.count} reviews{" "}
                            {row.count === 3 && (
                              <span className="badge badge-positive">Emerging</span>
                            )}
                          </p>
                          <p>
                            {!convenience || !row.quality || row.miles === undefined
                              ? origin && row.miles !== undefined
                                ? String(row.miles) + " mi · "
                                : "Distance unavailable · "
                              : null}
                            {row.price} ·{" "}
                            {row.open === null ? "Hours unknown" : row.open ? "Open now" : "Closed"}
                          </p>
                          <div className="chip-row">
                            {["Save", "Review"].map((label) => (
                              <button
                                key={label}
                                className="button button-secondary"
                                type="button"
                                aria-label={label + " at " + row.name}
                                onClick={() => {
                                  act(label + " · " + row.name);
                                }}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          {action.endsWith(row.name) &&
                            (signedIn ? (
                              <p role="status">Preview · {action}</p>
                            ) : (
                              <SignInGate
                                action={action}
                                onSignIn={() => {
                                  login(true);
                                  act("");
                                }}
                              />
                            ))}
                        </article>
                      </div>
                    ))}
                  </div>
                  {rows.length > 4 && (
                    <nav aria-label="Results pages" className="pages">
                      <button
                        type="button"
                        disabled={!page}
                        onClick={() => {
                          jump(page - 1);
                        }}
                      >
                        Previous
                      </button>
                      <span role="status">
                        Page {page + 1} of {Math.ceil(rows.length / 4)}
                      </span>
                      <button
                        type="button"
                        disabled={(page + 1) * 4 >= rows.length}
                        onClick={() => {
                          jump(page + 1);
                        }}
                      >
                        Next page
                      </button>
                    </nav>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
