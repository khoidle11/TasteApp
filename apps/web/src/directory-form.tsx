"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  buildMenuItemLocationFacts,
  type AddressPreview,
  type MenuItemDto,
  type MenuItemTarget,
  type LocationKind,
  type MenuItemTargetOptions
} from "@tasteapp/contracts";
import {
  findRestaurants,
  findExistingMenuItems,
  previewAddress,
  submitRestaurant,
  submitDirectoryProposal
} from "../app/contribute/menu-item-actions";

type Mode = "new-restaurant" | "add-location" | "restaurant-correction" | "menu-correction";
export function DirectoryContributionForm({
  restaurantHandle,
  restaurantName,
  locationName
}: { restaurantHandle?: string; restaurantName?: string; locationName?: string } = {}) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [query, setQuery] = useState(restaurantName ?? "");
  const [targets, setTargets] = useState<MenuItemTarget[]>([]);
  const [restaurant, setRestaurant] = useState<MenuItemTarget | null>(null);
  const [locationId, setLocationId] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [kind, setKind] = useState<LocationKind>("STANDALONE");
  const [menuQuery, setMenuQuery] = useState("");
  const [items, setItems] = useState<MenuItemDto[]>([]);
  const [item, setItem] = useState<MenuItemDto | null>(null);
  const [price, setPrice] = useState("");
  const [active, setActive] = useState(true);
  const [note, setNote] = useState("");
  const [origin, setOrigin] = useState<MenuItemTargetOptions["origin"]>();
  const [preview, setPreview] = useState<AddressPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const selectedLocation = restaurant?.locations.find((location) => location.id === locationId);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("tasteapp-search-origin");
      if (raw) setOrigin(JSON.parse(raw) as MenuItemTargetOptions["origin"]);
    } catch {
      /* Search remains available. */
    }
  }, []);
  useEffect(() => {
    if (!mode || mode === "new-restaurant" || (!query.trim() && !origin && !restaurantHandle))
      return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void findRestaurants(query, {
        origin,
        handle: query === restaurantName ? restaurantHandle : undefined
      })
        .then(async (results) => {
          if (!results.length && query) results = await findRestaurants(query, { origin });
          if (cancelled) return;
          setTargets(results);
          if (restaurantName && query === restaurantName && results.length === 1) {
            const first = results[0];
            if (first) {
              setRestaurant(first);
              setName(first.name);
              const location =
                first.locations.find((entry) => entry.name === locationName) ??
                (first.locations.length === 1 ? first.locations[0] : undefined);
              if (location) {
                setLocationId(location.id);
                setAddress(location.address ?? "");
              }
            }
          }
        })
        .catch(() => {
          if (!cancelled) setMessage("Unable to find places. Please try again.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, query, origin, restaurantHandle, restaurantName, locationName]);
  useEffect(() => {
    if (mode !== "menu-correction" || !restaurant || !menuQuery.trim()) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void findExistingMenuItems(restaurant.id, menuQuery)
        .then((results) => {
          if (!cancelled) setItems(results);
        })
        .catch(() => {
          if (!cancelled) setMessage("Unable to load menu items.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, restaurant, menuQuery]);
  function chooseRestaurant(next: MenuItemTarget) {
    setRestaurant(next);
    setLocationId("");
    setName(next.name);
    setAddress("");
    setItem(null);
    setItems([]);
  }
  function chooseLocation(id: string) {
    setLocationId(id);
    setAddress(restaurant?.locations.find((location) => location.id === id)?.address ?? "");
    const facts = item?.locations.find((location) => location.locationId === id);
    setPrice(facts?.priceMinMinor == null ? "" : (facts.priceMinMinor / 100).toFixed(2));
    setActive(facts?.active ?? true);
  }
  function chooseMode(next: Mode) {
    setMode(next);
    setName("");
    setPreview(null);
    setMessage("");
  }
  async function submit(confirmedAddress: string) {
    if (!mode || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (mode === "new-restaurant")
        await submitRestaurant({
          restaurantName: name,
          firstLocation: {
            name,
            kind,
            ...(confirmedAddress ? { address: confirmedAddress } : {}),
            ...(website ? { websiteUrl: website } : {})
          }
        });
      else if (restaurant && mode === "add-location")
        await submitDirectoryProposal({
          kind: mode,
          restaurantId: restaurant.id,
          location: {
            name: name || restaurant.name,
            address: confirmedAddress,
            kind,
            ...(website ? { websiteUrl: website } : {})
          }
        });
      else if (restaurant && mode === "restaurant-correction" && locationId)
        await submitDirectoryProposal({
          kind: mode,
          restaurantId: restaurant.id,
          locationId,
          restaurantName: name,
          address: confirmedAddress,
          note
        });
      else if (restaurant && mode === "menu-correction" && item)
        await submitDirectoryProposal({
          kind: mode,
          restaurantId: restaurant.id,
          menuItemId: item.id,
          name,
          location: buildMenuItemLocationFacts({
            locationId,
            active,
            price,
            maxPrice: "",
            currency: "USD",
            lastSeen: ""
          }),
          note
        });
      else return;
      setDone(true);
    } catch {
      setMessage("Unable to submit the update. Check the details and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (busy) return;
    if (mode === "menu-correction" || (kind === "FOOD_TRUCK" && !address)) {
      await submit(address);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      setPreview(await previewAddress(address));
    } catch {
      setPreview({ status: "unavailable" });
    } finally {
      setBusy(false);
    }
  }
  const field = (
    label: string,
    value: string,
    update: (value: string) => void,
    placeholder = ""
  ) => (
    <label className="wizard-label">
      {label}
      <input
        className="wizard-input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          update(event.target.value);
        }}
      />
    </label>
  );
  return (
    <section className="contribution-wizard directory-wizard" aria-label="Directory updates">
      {done ? (
        <div className="wizard-success">
          <span className="success-check">✓</span>
          <h1>Suggestion received</h1>
          <p>We’ll check your details before updating the directory.</p>
          <Link className="button button-secondary" href="/dishes">
            Done
          </Link>
        </div>
      ) : preview ? (
        <>
          <h1>Confirm the address</h1>
          <p>Does this match the place you’re adding or correcting?</p>
          <div className="wizard-summary">
            <strong>{name || restaurant?.name}</strong>
            <p>{preview.status === "matched" ? preview.address : address}</p>
            <small>
              {preview.status === "matched"
                ? "Standardized map address"
                : "Address lookup unavailable. You can correct or submit the address you entered."}
            </small>
          </div>
          <div className="wizard-footer">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setPreview(null);
              }}
            >
              Change address
            </button>
            <button
              className="button button-primary"
              type="button"
              disabled={busy}
              onClick={() => void submit(preview.status === "matched" ? preview.address : address)}
            >
              Confirm & submit
            </button>
          </div>
        </>
      ) : !mode ? (
        <>
          <h1>Directory updates</h1>
          <p>Suggest missing places or correct existing listings.</p>
          <div className="wizard-list">
            {(
              [
                ["new-restaurant", "Add a restaurant"],
                ["add-location", "Add a location"],
                ["restaurant-correction", "Correct restaurant details"],
                ["menu-correction", "Correct an existing menu item"]
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={value}
                className="wizard-row"
                onClick={() => {
                  chooseMode(value);
                }}
              >
                {label}
                <span>›</span>
              </button>
            ))}
          </div>
          <p className="wizard-hint">
            Directory changes are reviewed before published information changes.
          </p>
        </>
      ) : (
        <>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setMode(null);
              setPreview(null);
            }}
          >
            ‹ Directory updates
          </button>
          <h1>
            {mode === "new-restaurant"
              ? "Add a restaurant"
              : mode === "add-location"
                ? "Add a location"
                : mode === "menu-correction"
                  ? "Correct menu details"
                  : "Correct restaurant details"}
          </h1>
          {mode !== "new-restaurant" && (
            <>
              {field("Find a restaurant", query, (value) => {
                setQuery(value);
                setRestaurant(null);
                setLocationId("");
              })}
              <div className="wizard-list">
                {targets.map((target) => (
                  <button
                    type="button"
                    key={target.id}
                    className={`wizard-row ${restaurant?.id === target.id ? "selected" : ""}`}
                    onClick={() => {
                      chooseRestaurant(target);
                    }}
                  >
                    {target.name}
                  </button>
                ))}
              </div>
            </>
          )}
          {mode === "new-restaurant" || restaurant ? (
            <>
              {mode === "menu-correction" ? (
                <>
                  {field("Find an existing menu item", menuQuery, (value) => {
                    setMenuQuery(value);
                    setItems([]);
                    setItem(null);
                  })}
                  <div className="wizard-list">
                    {items.map((result) => (
                      <button
                        type="button"
                        className={`wizard-row ${item?.id === result.id ? "selected" : ""}`}
                        key={result.id}
                        onClick={() => {
                          setItem(result);
                          setName(result.name);
                          setLocationId("");
                        }}
                      >
                        {result.name}
                      </button>
                    ))}
                  </div>
                  {item && field("Menu name", name, setName)}
                </>
              ) : (
                field(mode === "add-location" ? "Location name" : "Restaurant name", name, setName)
              )}
              {restaurant && (mode === "restaurant-correction" || mode === "menu-correction") && (
                <label className="wizard-label">
                  Location
                  <select
                    className="wizard-input"
                    value={locationId}
                    onChange={(event) => {
                      chooseLocation(event.target.value);
                    }}
                  >
                    <option value="">Select location</option>
                    {restaurant.locations
                      .filter(
                        (loc) =>
                          mode !== "menu-correction" ||
                          item?.locations.some((entry) => entry.locationId === loc.id)
                      )
                      .map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {mode === "menu-correction" && locationId && (
                <>
                  {field("Last-known price", price, setPrice)}
                  <label className="wizard-label">
                    Availability
                    <select
                      className="wizard-input"
                      value={active ? "yes" : "no"}
                      onChange={(event) => {
                        setActive(event.target.value === "yes");
                      }}
                    >
                      <option value="yes">Currently served</option>
                      <option value="no">No longer served</option>
                    </select>
                  </label>
                </>
              )}
              {mode !== "menu-correction" && (
                <>
                  {field("Location address", address, setAddress, "Search or enter an address")}
                  {origin && <p className="wizard-hint">Near your session location</p>}
                  {(mode === "new-restaurant" || mode === "add-location") && (
                    <>
                      <label className="wizard-label">
                        Location type
                        <select
                          className="wizard-input"
                          value={kind}
                          onChange={(event) => {
                            const value = event.target.value;
                            if (
                              value === "STANDALONE" ||
                              value === "CANTEEN" ||
                              value === "FOOD_TRUCK"
                            )
                              setKind(value);
                          }}
                        >
                          <option value="STANDALONE">Restaurant</option>
                          <option value="CANTEEN">Food hall / canteen</option>
                          <option value="FOOD_TRUCK">Food truck</option>
                        </select>
                      </label>
                      {field("Website (optional)", website, setWebsite, "https://")}
                    </>
                  )}
                </>
              )}
              {mode.endsWith("correction") && (
                <label className="wizard-label">
                  Additional details (optional)
                  <textarea
                    className="wizard-input"
                    value={note}
                    onChange={(event) => {
                      setNote(event.target.value);
                    }}
                  />
                </label>
              )}
              <button
                className="button button-primary"
                type="button"
                disabled={
                  busy ||
                  !name.trim() ||
                  (mode === "menu-correction"
                    ? !item
                    : !address.trim() && !(mode === "new-restaurant" && kind === "FOOD_TRUCK")) ||
                  (mode === "restaurant-correction" && !selectedLocation)
                }
                onClick={() => void confirm()}
              >
                {mode === "menu-correction" ? "Submit suggestion" : "Next"}
              </button>
            </>
          ) : null}
        </>
      )}
      <p role="status" aria-live="polite" className="wizard-hint">
        {busy ? "Checking…" : message}
      </p>
    </section>
  );
}
