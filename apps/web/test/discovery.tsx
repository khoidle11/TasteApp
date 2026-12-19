import { Bowl } from "./ramen";
import { SignInGate } from "../src/dish-actions";
import { entries } from "./examples";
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
  const [zip, setZip] = useState(scene === "empty" ? "98199" : "98103");
  const [location, setLocation] = useState(scene === "convenience" ? "Fremont" : "");
  const [convenience, setMode] = useState(scene === "convenience");
  const [prompt, ask] = useState(scene === "origin");
  const [editing, edit] = useState(!area);
  const origin = location || (area.startsWith("98") ? area + " center" : "");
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
  const start = useRef(0);
  const rows = entries(area, origin, convenience, filters, dish);
  function shift() {
    pan(view === "Ballard" ? "Fremont" : "Ballard");
    move(true);
  }

  function apply(value: string) {
    move(false);
    showMap(value.startsWith("Map"));
    setArea(value);
    edit(false);
    ask(false);
    if (convenience && !location && !value.startsWith("98") && value !== "2 mi radius") {
      ask(true);
      setMode(false);
    }
  }
  const matches = dishes.filter((item) => item.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <main className="stack-list discovery">
      <p className="eyebrow">TasteApp · Preview</p>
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
              <label>
                ZIP{" "}
                <select
                  value={zip}
                  onChange={(e) => {
                    setZip(e.target.value);
                  }}
                >
                  {["98103", "98107", "98199"].map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </label>
              <Button
                primary
                onClick={() => {
                  apply(zip);
                }}
              >
                Use ZIP {zip}
              </Button>
              <Button
                onClick={() => {
                  apply("King County");
                }}
              >
                King County
              </Button>
              <Button
                onClick={() => {
                  if (!location) setLocation(origin || "Fremont");
                  apply("2 mi radius");
                }}
              >
                2 mi radius · {origin || "Fremont"}
              </Button>
            </>
          ) : (
            <>
              <div className="chip-row">
                <strong>{area}</strong>
                <Button
                  onClick={() => {
                    edit(true);
                  }}
                >
                  Change area
                </Button>
              </div>
              <label>
                Distance from{" "}
                <select
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                  }}
                >
                  {(!convenience || area.startsWith("98")) && area !== "2 mi radius" && (
                    <option value="">{area.startsWith("98") ? area + " center" : "Not set"}</option>
                  )}
                  <option>Fremont</option>
                  {area !== "98103" && <option>98103 center</option>}
                  {area !== "98107" && <option>98107 center</option>}
                </select>
              </label>
              <div className="chip-row">
                <FilterChip
                  label="Food Quality"
                  selected={!convenience}
                  onToggle={() => {
                    setMode(false);
                    ask(false);
                  }}
                />
                <FilterChip
                  label="Convenience"
                  selected={convenience}
                  onToggle={() => {
                    if (origin) {
                      setMode(true);
                      ask(false);
                    } else ask(true);
                  }}
                />
              </div>
              {prompt && (
                <>
                  <h2>Where should we measure distance from?</h2>
                  <Button
                    onClick={() => {
                      setLocation(origin || "Fremont");
                      setMode(true);
                      ask(false);
                    }}
                  >
                    Use {origin || "Fremont"}
                  </Button>
                </>
              )}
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
              <details open={filters.length > 0}>
                <summary>Filters · {filters.length}</summary>
                <div className="chip-row">
                  {["$$", "Vegetarian", "Open now"].map((label) => (
                    <FilterChip
                      key={label}
                      label={label === "$$" ? "Price · $$" : label}
                      selected={filters.includes(label)}
                      onToggle={() => {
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
              {!rows.length && entries(area, origin, convenience, [], dish).length ? (
                <>
                  <h2>No matching dishes</h2>
                  <p className="state-note">Some places are still filling in the blanks 🍜</p>
                  <Button
                    primary
                    onClick={() => {
                      filter([]);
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
                rows.map((row, i) => (
                  <div key={row.name}>
                    {!row.count && <h2>Not yet ranked</h2>}
                    <article className="state-note stack-list">
                      <strong>
                        {row.name} · {row.place}
                      </strong>
                      <div className="chip-row">
                        {row.quality && <strong>Food Quality #{row.quality}</strong>}
                        {convenience && !!row.count && row.miles !== undefined && (
                          <strong>Convenience #{i + 1}</strong>
                        )}
                      </div>
                      <p>
                        {row.count} reviews{" "}
                        {row.count === 3 && <span className="badge badge-positive">Emerging</span>}
                      </p>
                      <p>
                        {origin && row.miles !== undefined
                          ? String(row.miles) + " mi"
                          : "Distance unavailable"}{" "}
                        · {row.price} ·{" "}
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
                ))
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
