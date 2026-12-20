import { Bowl } from "./ramen";
import { SignInGate } from "../src/dish-actions";
import { entries, resolveArea, implicitOrigin } from "./examples";
import { useEffect, useState, useRef, type ReactNode } from "react";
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
    ["area", "search", "missing", "location", "denied", "unavailable"].includes(scene)
      ? ""
      : scene === "empty"
        ? "98199"
        : scene === "nearby"
          ? "Seattle"
          : "King County"
  );
  const [areaText, typeArea] = useState("");
  const [invalid, showError] = useState(false);
  const [radius, setRadius] = useState(0);
  const [location, setLocation] = useState(scene.startsWith("convenience") ? "Fremont" : "");
  const [convenience, setMode] = useState(scene.startsWith("convenience"));
  const [radiusCenter, setRadiusCenter] = useState("");
  const [permission, respond] = useState(
    scene === "denied" ? "denied" : scene === "unavailable" ? "unavailable" : ""
  );
  const [editing, edit] = useState(scene === "area" || !!permission);
  const popup = useRef<HTMLDialogElement>(null);
  const areaField = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const requesting = !!dish && !area && !editing;
  useEffect(() => {
    if (!requesting) return;
    const dialog = popup.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, [requesting]);
  useEffect(() => {
    if (permission === "allowed") heading.current?.focus();
    else if (permission) areaField.current?.focus();
  }, [permission]);
  function manualEntry() {
    respond("denied");
    edit(true);
  }
  const defaultOrigin = radiusCenter || implicitOrigin(area);
  const origin = location || defaultOrigin;
  const [filters, filter] = useState(
    scene === "filtered"
      ? ["$$", "Vegetarian", "Open now"]
      : scene === "filters"
        ? ["Vegetarian", "Open now"]
        : []
  );
  const [map, showMap] = useState(["map", "origin", "changed"].includes(scene));
  const [view, pan] = useState(scene === "changed" ? "Ballard" : "Fremont");
  const [changed, move] = useState(scene === "changed");
  const [signedIn, login] = useState(false);
  const [action, act] = useState<{ label: string; restaurant: string; confirmed: boolean } | null>(
    scene === "signin" ? { label: "Save", restaurant: "Menya Musashi", confirmed: false } : null
  );
  const returnControl = useRef<HTMLButtonElement>(null);
  const [page, go] = useState(scene.endsWith("2") ? 1 : 0);
  const results = useRef<HTMLDivElement>(null);
  function jump(value: number) {
    go(value);
    results.current?.scrollTo(0, 0);
  }
  const start = useRef(0);
  const rows = entries(area, origin, convenience, filters, dish, defaultOrigin);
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
    setLocation("");
    if (!value.endsWith(" mi radius")) setRadiusCenter("");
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
                  act(null);
                  edit(!area && !!permission);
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
              act(null);
            }}
          >
            Back to dishes
          </Button>
          <header className="dish-title">
            <h1 tabIndex={-1} ref={heading}>
              {dish}
            </h1>
            <div>
              <Bowl angle={20} />
              <small>Dish illustration</small>
            </div>
          </header>
          {requesting ? (
            <>
              <section className="loading-results" aria-busy="true" aria-label="Dish rankings">
                <p role="status">Loading results…</p>
                {[0, 1, 2, 3].map((n) => (
                  <div key={n} aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                ))}
              </section>
              <dialog
                className="location-popup"
                ref={popup}
                aria-labelledby="location-title"
                aria-describedby="location-reason location-preview"
                onCancel={manualEntry}
              >
                <h2 id="location-title">Use your location?</h2>
                <p id="location-reason">
                  Find nearby places. You can change the area in your results.
                </p>
                <p className="measure" id="location-preview">
                  Preview only · Simulates Seattle. No location data is collected.
                </p>
                <Button
                  primary
                  onClick={() => {
                    respond("allowed");
                    apply("Seattle");
                  }}
                >
                  Use my location
                </Button>
                <Button onClick={manualEntry}>Enter an area instead</Button>
                <details>
                  <summary>Preview options</summary>
                  <Button
                    onClick={() => {
                      respond("unavailable");
                      edit(true);
                    }}
                  >
                    Simulate unavailable location
                  </Button>
                </details>
              </dialog>
            </>
          ) : editing ? (
            <>
              <h2>Choose an area</h2>
              {!area && permission === "unavailable" && (
                <p role="status">Location unavailable. Enter an area to continue.</p>
              )}
              <form
                className="stack-list"
                onSubmit={(event) => {
                  event.preventDefault();
                  const resolved = resolveArea(areaText);
                  if (!resolved) {
                    showError(true);
                    return;
                  }
                  if (radius) {
                    setRadiusCenter(resolved);
                    apply(String(radius) + " mi radius");
                  } else apply(resolved);
                }}
              >
                <label>
                  Where are you looking?
                  <input
                    ref={areaField}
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
                  <p role="alert">Sorry, please enter a valid ZIP code, city, county or state.</p>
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
                      area.endsWith(" mi radius")
                        ? radiusCenter
                        : area.startsWith("Map")
                          ? ""
                          : area
                    );
                    setRadius(area.endsWith(" mi radius") ? Number.parseInt(area, 10) : 0);
                    showError(false);
                    edit(true);
                  }}
                >
                  Change area
                </Button>
              </div>
              <p className="measure">
                Approximate distances{location || radiusCenter ? " from " + origin : ""}
              </p>
              <div className="distance-tools">
                {!map && (
                  <button
                    type="button"
                    className="map-adjust"
                    onClick={() => {
                      showMap(true);
                    }}
                  >
                    Adjust on map
                  </button>
                )}
                <button
                  className="convenience"
                  role="switch"
                  aria-label="Convenience"
                  aria-checked={convenience}
                  type="button"
                  onClick={() => {
                    jump(0);
                    setMode(!convenience);
                  }}
                >
                  Convenience
                  <span aria-hidden="true" />
                </button>
              </div>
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
                  <p className="measure">
                    Measure from a point to update distances only. Search this area to replace the
                    results.
                  </p>
                  <Button
                    onClick={() => {
                      setLocation(view);
                      jump(0);
                    }}
                  >
                    Measure from this point
                  </Button>
                  <button
                    type="button"
                    disabled={!location}
                    className="map-adjust"
                    onClick={() => {
                      setLocation("");
                      jump(0);
                    }}
                  >
                    Use area default
                  </button>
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
              {!rows.length &&
              entries(area, origin, convenience, [], dish, defaultOrigin).length ? (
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
                                  Convenience #{page * 4 + i + 1} · ≈{row.miles} mi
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
                                ? "≈" + String(row.miles) + " mi · "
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
                                ref={
                                  action?.restaurant === row.name && action.label === label
                                    ? returnControl
                                    : null
                                }
                                aria-label={label + " at " + row.name}
                                onClick={() => {
                                  act({ label, restaurant: row.name, confirmed: signedIn });
                                }}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          {action?.restaurant === row.name && !signedIn && (
                            <SignInGate
                              action={action.label + " · " + action.restaurant}
                              onSignIn={() => {
                                login(true);
                                returnControl.current?.focus();
                              }}
                            />
                          )}
                          <div role="status" aria-atomic="true">
                            {action?.restaurant === row.name &&
                              signedIn &&
                              (action.confirmed
                                ? "Preview · " + action.label + " · " + action.restaurant
                                : "Signed in. Choose " +
                                  action.label +
                                  " again to confirm at " +
                                  action.restaurant +
                                  ".")}
                          </div>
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
