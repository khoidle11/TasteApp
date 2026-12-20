"use client";

import { useState, type SubmitEvent } from "react";
import {
  buildMenuItemLocationFacts,
  type CanonicalDish,
  type MenuItemDto,
  type MenuItemTarget
} from "@tasteapp/contracts";
import {
  createMenuItemContribution,
  findCanonicalDishes,
  findExistingMenuItems,
  findRestaurants,
  submitMenuItemLocationContribution
} from "../app/contribute/menu-item-actions";

export function MenuItemContributionForm() {
  const [restaurantQuery, setRestaurantQuery] = useState("");
  const [restaurants, setRestaurants] = useState<MenuItemTarget[]>([]);
  const [restaurant, setRestaurant] = useState<MenuItemTarget | null>(null);
  const [dishQuery, setDishQuery] = useState("");
  const [dishes, setDishes] = useState<CanonicalDish[]>([]);
  const [dish, setDish] = useState<CanonicalDish | null>(null);
  const [name, setName] = useState("");
  const [checked, setChecked] = useState(false);
  const [suggestions, setSuggestions] = useState<MenuItemDto[]>([]);
  const [existing, setExisting] = useState<MenuItemDto | null>(null);
  const [createNew, setCreateNew] = useState(false);
  const [locationId, setLocationId] = useState("");
  const [active, setActive] = useState(true);
  const [price, setPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [lastSeen, setLastSeen] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch {
      setMessage(
        "Unable to complete the request. Please check your details or sign in again and retry."
      );
    } finally {
      setBusy(false);
    }
  }

  function resetMenu() {
    setChecked(false);
    setSuggestions([]);
    setExisting(null);
    setCreateNew(false);
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!restaurant || !checked) return;
    void run(async () => {
      const location = buildMenuItemLocationFacts({
        locationId,
        active,
        price,
        maxPrice,
        currency,
        lastSeen
      });
      let result: MenuItemDto;
      if (existing && location)
        result = await submitMenuItemLocationContribution(existing.id, location);
      else if (createNew && dish)
        result = await createMenuItemContribution({
          restaurantId: restaurant.id,
          canonicalDishId: dish.id,
          name,
          location
        });
      else return;
      setMessage(`Thanks! Your contribution for ${result.name} is waiting for review.`);
      setName("");
      resetMenu();
      setPrice("");
      setMaxPrice("");
      setLastSeen("");
      setActive(true);
    });
  }

  return (
    <form className="menu-contribution" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>1. Find a restaurant</legend>
        <div className="form-grid">
          <label>
            Restaurant name
            <input
              value={restaurantQuery}
              onChange={(event) => {
                setRestaurantQuery(event.target.value);
                setRestaurant(null);
                setLocationId("");
                setRestaurants([]);
                resetMenu();
              }}
            />
          </label>
          <button
            className="button button-secondary"
            type="button"
            disabled={!restaurantQuery.trim()}
            onClick={() =>
              void run(async () => {
                const results = await findRestaurants(restaurantQuery);
                setRestaurants(results);
                if (!results.length) setMessage("No matching restaurants found.");
              })
            }
          >
            Find restaurants
          </button>
        </div>
        {restaurants.length > 0 && (
          <label>
            Choose restaurant
            <select
              value={restaurant?.id ?? ""}
              onChange={(event) => {
                setRestaurant(restaurants.find((item) => item.id === event.target.value) ?? null);
                setLocationId("");
                resetMenu();
              }}
            >
              <option value="">Select a restaurant</option>
              {restaurants.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </fieldset>
      {restaurant && (
        <fieldset disabled={busy}>
          <legend>2. Check the menu</legend>
          <div className="form-grid">
            <label>
              Actual menu name
              <input
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  resetMenu();
                }}
              />
            </label>
            <button
              className="button button-secondary"
              type="button"
              disabled={!name.trim()}
              onClick={() =>
                void run(async () => {
                  const matches = await findExistingMenuItems(restaurant.id, name);
                  setSuggestions(matches);
                  setCreateNew(matches.length === 0);
                  setExisting(null);
                  setLocationId("");
                  setChecked(true);
                })
              }
            >
              Check for existing dishes
            </button>
          </div>
          {checked && (
            <>
              <label>
                Menu Item
                <select
                  value={existing?.id ?? (createNew ? "new" : "")}
                  onChange={(event) => {
                    setExisting(suggestions.find((item) => item.id === event.target.value) ?? null);
                    setCreateNew(event.target.value === "new");
                    setLocationId("");
                  }}
                >
                  <option value="">Choose a Menu Item</option>
                  <option value="new">Add a different Menu Item</option>
                  {suggestions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              {suggestions.length === 0 && (
                <p className="form-help">No existing Menu Items found.</p>
              )}
            </>
          )}
          {checked && createNew && (
            <div className="form-grid">
              <label>
                Canonical Dish name
                <input
                  value={dishQuery}
                  onChange={(event) => {
                    setDishQuery(event.target.value);
                    setDish(null);
                    setDishes([]);
                  }}
                />
              </label>
              <button
                className="button button-secondary"
                type="button"
                disabled={!dishQuery.trim()}
                onClick={() =>
                  void run(async () => {
                    const results = await findCanonicalDishes(dishQuery);
                    setDishes(results);
                    if (!results.length) setMessage("No matching Canonical Dishes found.");
                  })
                }
              >
                Find dishes
              </button>
              {dishes.length > 0 && (
                <label className="full-field">
                  Canonical Dish
                  <select
                    value={dish?.id ?? ""}
                    onChange={(event) => {
                      setDish(dishes.find((item) => item.id === event.target.value) ?? null);
                    }}
                  >
                    <option value="">Select a dish</option>
                    {dishes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
        </fieldset>
      )}
      {restaurant && checked && ((createNew && dish !== null) || existing !== null) && (
        <fieldset disabled={busy}>
          <legend>3. Location and menu facts</legend>
          <label>
            Serving Location
            <select
              value={locationId}
              onChange={(event) => {
                setLocationId(event.target.value);
                const found = existing?.locations.find(
                  (item) => item.locationId === event.target.value
                );
                const facts = found?.pendingProposal ?? found;
                setActive(facts?.active ?? true);
                setPrice(
                  facts?.priceMinMinor == null ? "" : (facts.priceMinMinor / 100).toFixed(2)
                );
                setMaxPrice(
                  facts?.priceMaxMinor == null ? "" : (facts.priceMaxMinor / 100).toFixed(2)
                );
                setCurrency(facts?.currency ?? "USD");
                setLastSeen(facts?.lastSeenAt?.slice(0, 10) ?? "");
              }}
            >
              <option value="">{existing ? "Choose a location" : "Location not known yet"}</option>
              {restaurant.locations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.address ? ` · ${item.address}` : ""}
                </option>
              ))}
            </select>
          </label>
          {locationId && (
            <div className="form-grid">
              <label>
                <span>Currently served</span>
                <select
                  value={active ? "yes" : "no"}
                  onChange={(event) => {
                    setActive(event.target.value === "yes");
                  }}
                >
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </label>
              <label>
                Last-known price
                <input
                  inputMode="decimal"
                  value={price}
                  onChange={(event) => {
                    setPrice(event.target.value);
                  }}
                  placeholder="15.00"
                />
              </label>
              <label>
                Maximum price (optional)
                <input
                  inputMode="decimal"
                  value={maxPrice}
                  onChange={(event) => {
                    setMaxPrice(event.target.value);
                  }}
                />
              </label>
              <label>
                Currency
                <input
                  maxLength={3}
                  value={currency}
                  onChange={(event) => {
                    setCurrency(event.target.value);
                  }}
                />
              </label>
              <label>
                Last seen (optional)
                <input
                  type="date"
                  value={lastSeen}
                  onChange={(event) => {
                    setLastSeen(event.target.value);
                  }}
                />
              </label>
            </div>
          )}
          <button
            className="button button-primary"
            disabled={Boolean(existing && !locationId)}
            type="submit"
          >
            Submit for review
          </button>
        </fieldset>
      )}
      <p role="status" aria-live="polite">
        {busy ? "Working…" : message}
      </p>
    </form>
  );
}
