import { DishActions, ReviewSignals, SignInGate } from "../src/dish-actions";
import { RankCard, findDemoCard } from "../src/mvp-experience";
import { useState } from "react";
import { SearchField, FilterChip } from "../src/search-controls";

export function Showcase() {
  const [query, setQuery] = useState("Tonkotsu ramen");
  const [filters, setFilters] = useState(["Open now"]);
  return (
    <main style={{ padding: 16 }} className="mvp-shell stack-list">
      <h1>Dish discovery</h1>
      <SearchField value={query} onChange={setQuery} />
      <details open>
        <summary style={{ minHeight: 44, paddingTop: 10 }}>Filters</summary>
        <div className="chip-row">
          {["Price · $$", "Vegetarian", "Open now"].map((label) => (
            <FilterChip
              key={label}
              label={label}
              selected={filters.includes(label)}
              onToggle={() => {
                setFilters(
                  filters.includes(label)
                    ? filters.filter((item) => item !== label)
                    : [...filters, label]
                );
              }}
            />
          ))}
        </div>
      </details>
      <Examples />
    </main>
  );
}

function Examples() {
  const [report, setReport] = useState("");
  const [signedIn, signIn] = useState(false);
  const [action, setAction] = useState("");
  const [error, retry] = useState(true);
  const [selected, select] = useState("");
  const first = findDemoCard("restaurant-dish-kizuki-ramen");
  const second = findDemoCard("restaurant-dish-menya-musashi");
  const third = findDemoCard("restaurant-dish-danbo");
  if (!first || !second || !third) throw new Error("Missing rank examples");
  return (
    <>
      <h2>Food Quality · King County</h2>
      <p>Distances from Fremont</p>
      <RankCard
        card={first}
        reviewCount={3}
        selected={selected === first.restaurantName}
        onSelect={() => {
          setAction("");
          select(selected === first.restaurantName ? "" : first.restaurantName);
        }}
      />
      <h2>Convenience · King County</h2>
      <RankCard
        card={{ ...second, isSaved: false }}
        reviewCount={12}
        convenienceRank={1}
        selected={selected === second.restaurantName}
        onSelect={() => {
          setAction("");
          select(selected === second.restaurantName ? "" : second.restaurantName);
        }}
      />
      <RankCard
        card={{
          ...first,
          distanceLabel: null,
          restaurantName: "Bowl House",
          locationLabel: "Queen Anne"
        }}
        reviewCount={3}
        selected={selected === "Bowl House"}
        onSelect={() => {
          setAction("");
          select(selected === "Bowl House" ? "" : "Bowl House");
        }}
      />
      <h2>Not yet ranked</h2>
      <RankCard
        card={{ ...third, state: "default", rank: null, highlights: [] }}
        reviewCount={0}
        selected={selected === third.restaurantName}
        onSelect={() => {
          setAction("");
          select(selected === third.restaurantName ? "" : third.restaurantName);
        }}
      />
      <h2>Review signals</h2>
      <ReviewSignals />
      {report && <p role="status">{report}</p>}
      <p aria-busy="true" role="status">
        Loading dishes…
      </p>
      {error ? (
        <div role="alert">
          Couldn't load dishes.{" "}
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              retry(false);
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <p role="status">Dishes loaded</p>
      )}
      <div style={{ position: selected ? "sticky" : "static", bottom: 8 }}>
        {!signedIn && (!selected || action) ? (
          <SignInGate
            action={action || "Save a dish"}
            onSignIn={() => {
              signIn(true);
              setAction("");
            }}
          />
        ) : (
          action && (
            <p className="state-note" role="status">
              {action}
            </p>
          )
        )}
        {selected && (
          <DishActions
            restaurant={selected}
            onReport={(reason) => {
              setReport("Report preview · " + selected + " · " + reason);
            }}
            onAction={(choice) => {
              setAction(choice + " · " + selected);
            }}
          />
        )}
      </div>
    </>
  );
}
