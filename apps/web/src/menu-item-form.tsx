"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  buildMenuItemLocationFacts,
  type CanonicalDish,
  type MenuItemDto,
  type MenuItemTarget,
  type MenuItemTargetOptions
} from "@tasteapp/contracts";
import {
  createDishType,
  createMenuItemContribution,
  findCanonicalDishes,
  findExistingMenuItems,
  findRestaurants,
  submitMenuItemLocationContribution
} from "../app/contribute/menu-item-actions";
import { DishPresetArt, dishPresets } from "./dish-preset-art";
import { getSearchOrigin, setSearchOrigin } from "./search-origin";

type Place = { restaurant: MenuItemTarget; location: MenuItemTarget["locations"][number] };
type DishChoice = { name: string; id?: string };
type Step = "place" | "dish" | "menu" | "confirm" | "success";
const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, " ");

export function MenuItemContributionForm({
  restaurantHandle,
  restaurantName,
  locationName,
  dishName
}: {
  restaurantHandle?: string;
  restaurantName?: string;
  locationName?: string;
  dishName?: string;
} = {}) {
  const [step, setStep] = useState<Step>("place");
  const [placeQuery, setPlaceQuery] = useState(restaurantName ?? "");
  const [targets, setTargets] = useState<MenuItemTarget[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [origin, setOrigin] = useState<MenuItemTargetOptions["origin"]>();
  const [dishQuery, setDishQuery] = useState(dishName ?? "");
  const [dishes, setDishes] = useState<CanonicalDish[]>([]);
  const [checkedDishQuery, setCheckedDishQuery] = useState("");
  const [dish, setDish] = useState<DishChoice | null>(null);
  const [menuName, setMenuName] = useState("");
  const [matches, setMatches] = useState<MenuItemDto[]>([]);
  const [checkedName, setCheckedName] = useState("");
  const [price, setPrice] = useState("");
  const [saved, setSaved] = useState<MenuItemDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const initial = useRef(true);
  const prefillDish = useRef(true);
  const changeReturn = useRef<Step | null>(null);
  const submittedDish = useRef<CanonicalDish | null>(null);
  const currentMatch = matches.find(
    (item) => normalize(item.name) === normalize(menuName) && item.canonicalDishId === dish?.id
  );
  const duplicate = currentMatch?.locations.some(
    (location) => location.locationId === place?.location.id
  );

  useEffect(() => {
    setOrigin(getSearchOrigin());
  }, []);

  useEffect(() => {
    if (step !== "place" || (!placeQuery.trim() && !origin && !restaurantHandle)) return;
    const cancellation = { cancelled: false };
    const timer = setTimeout(() => {
      setLoading(true);
      setMessage("");
      const handle = initial.current ? restaurantHandle : undefined;
      void findRestaurants(placeQuery, { origin, handle })
        .then((results) =>
          !results.length && handle && placeQuery && !cancellation.cancelled
            ? findRestaurants(placeQuery, { origin })
            : results
        )
        .then((results) => {
          if (cancellation.cancelled) return;
          setTargets(results);
          if (initial.current && (handle || restaurantName)) {
            const target = results.find(
              (item) =>
                item.urlHandle === handle ||
                normalize(item.name) === normalize(restaurantName ?? "")
            );
            const location =
              target?.locations.find(
                (item) => normalize(item.name) === normalize(locationName ?? "")
              ) ?? (target?.locations.length === 1 ? target.locations[0] : undefined);
            if (target && location) {
              setPlace({ restaurant: target, location });
              setStep("dish");
            }
            initial.current = false;
          }
          if (!results.length) setMessage("No matching places. Try another name.");
        })
        .catch(() => {
          if (!cancellation.cancelled) setMessage("Couldn’t load places. Try again.");
        })
        .finally(() => {
          if (!cancellation.cancelled) setLoading(false);
        });
    }, 350);
    return () => {
      cancellation.cancelled = true;
      clearTimeout(timer);
    };
  }, [step, placeQuery, origin, restaurantHandle, restaurantName, locationName]);

  useEffect(() => {
    if (step !== "dish" || !dishQuery.trim()) return;
    const cancellation = { cancelled: false };
    const timer = setTimeout(() => {
      setLoading(true);
      setMessage("");
      void findCanonicalDishes(dishQuery)
        .then((results) => {
          if (cancellation.cancelled) return;
          setDishes(results);
          setCheckedDishQuery(normalize(dishQuery));
          if (prefillDish.current && dishName && normalize(dishQuery) === normalize(dishName)) {
            prefillDish.current = false;
            const exact = results.find((result) => normalize(result.name) === normalize(dishName));
            if (exact) {
              setDish(exact);
              setMenuName(exact.name);
              setStep("menu");
            }
          }
        })
        .catch(() => {
          if (!cancellation.cancelled) setMessage("Couldn’t load dish matches. Try again.");
        })
        .finally(() => {
          if (!cancellation.cancelled) setLoading(false);
        });
    }, 350);
    return () => {
      cancellation.cancelled = true;
      clearTimeout(timer);
    };
  }, [step, dishQuery, dishName]);

  useEffect(() => {
    if (step !== "menu" || !place || !menuName.trim()) return;
    const cancellation = { cancelled: false };
    const timer = setTimeout(() => {
      setLoading(true);
      setMessage("");
      void findExistingMenuItems(place.restaurant.id, menuName)
        .then((results) => {
          if (!cancellation.cancelled) {
            setMatches(results);
            setCheckedName(normalize(menuName));
          }
        })
        .catch(() => {
          if (!cancellation.cancelled) setMessage("Couldn’t check this menu. Try again.");
        })
        .finally(() => {
          if (!cancellation.cancelled) setLoading(false);
        });
    }, 350);
    return () => {
      cancellation.cancelled = true;
      clearTimeout(timer);
    };
  }, [step, place, menuName]);

  function useLocation() {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setOrigin(next);
        setSearchOrigin(next);
      },
      () => {
        setMessage("Location unavailable. Search for a place instead.");
      },
      { timeout: 7000 }
    );
  }
  function choosePlace(next: Place) {
    initial.current = false;
    setPlace(next);
    setMessage("");
    setCheckedName("");
    setMatches([]);
  }
  function continuePlace() {
    if (!place) return;
    setStep(changeReturn.current ?? "dish");
    changeReturn.current = null;
  }
  function chooseDish(next: DishChoice) {
    submittedDish.current = null;
    setDish(next);
  }
  async function continueDish() {
    if (!dish) return;
    const next = dish;
    setBusy(true);
    setMessage("");
    try {
      const candidates = next.id ? [] : await findCanonicalDishes(next.name);
      const existing = candidates.find((item) => normalize(item.name) === normalize(next.name));
      const choice = existing ?? next;
      setDish(choice);
      setMenuName(choice.name);
      setCheckedName("");
      setMatches([]);
      setStep("menu");
    } catch {
      setMessage("Couldn’t check that dish type. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!place || !dish || !menuName.trim() || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const location = buildMenuItemLocationFacts({
        locationId: place.location.id,
        active: true,
        price,
        maxPrice: "",
        currency: "USD",
        lastSeen: ""
      });
      if (!location) return;
      const existingType =
        submittedDish.current ??
        (dish.id
          ? { ...dish, id: dish.id, verificationState: "verified" as const }
          : await createDishType(dish.name));
      submittedDish.current = existingType;
      const latest = await findExistingMenuItems(place.restaurant.id, menuName);
      const same = latest.find(
        (item) =>
          normalize(item.name) === normalize(menuName) && item.canonicalDishId === existingType.id
      );
      if (same?.locations.some((entry) => entry.locationId === place.location.id)) {
        setDish(existingType);
        setMatches(latest);
        setCheckedName(normalize(menuName));
        setStep("menu");
        return;
      }
      const result = same
        ? await submitMenuItemLocationContribution(same.id, location)
        : await createMenuItemContribution({
            restaurantId: place.restaurant.id,
            canonicalDishId: existingType.id,
            name: menuName,
            location
          });
      setSaved(result);
      setStep("success");
    } catch {
      setMessage("Couldn’t add the dish. Check your details and retry.");
    } finally {
      setBusy(false);
    }
  }
  const reviewHref = (item: MenuItemDto) =>
    `/reviews/new?${new URLSearchParams({ restaurantDishId: item.restaurantDishId, locationId: place?.location.id ?? "", name: item.name, restaurant: place?.restaurant.name ?? "", location: place?.location.name ?? "" })}`;
  const placeContext = place && (
    <div className="contribution-context">
      <span aria-hidden="true">⌖</span>
      <div>
        <strong>{place.restaurant.name}</strong>
        <small>{place.location.name}</small>
      </div>
      <button
        type="button"
        className="text-button"
        onClick={() => {
          changeReturn.current = step;
          setStep("place");
        }}
      >
        Change
      </button>
    </div>
  );
  const stepNumber = step === "place" ? 1 : step === "dish" ? 1 : step === "menu" ? 2 : 3;
  const choices = dishQuery.trim()
    ? dishes.map((result) => ({ id: result.id, name: result.name }))
    : dishPresets.map((preset) => ({ name: preset.name }));
  return (
    <section className="contribution-wizard" aria-label="Add a missing dish">
      {step !== "success" && (
        <div className="wizard-progress" aria-label={`Step ${String(stepNumber)} of 3`}>
          <span style={{ width: `${String((stepNumber / 3) * 100)}%` }} />
        </div>
      )}
      {step === "place" && (
        <>
          <h1>Where did you eat?</h1>
          <p>Choose the restaurant location where you had the dish.</p>
          <button className="subtle-location" type="button" onClick={useLocation}>
            {origin ? "⌖ Near your search location" : "⌖ Use my location"}
          </button>
          <label className="wizard-label">
            Search restaurant or location
            <input
              className="wizard-input"
              value={placeQuery}
              onChange={(event) => {
                initial.current = false;
                setPlaceQuery(event.target.value);
              }}
              placeholder="Find a place"
            />
          </label>
          <div className="wizard-list">
            {targets.map((restaurant) => (
              <PlaceResults
                key={restaurant.id}
                restaurant={restaurant}
                selectedId={place?.location.id}
                onChoose={choosePlace}
              />
            ))}
          </div>
          <button
            type="button"
            className="button button-primary"
            disabled={!place}
            onClick={continuePlace}
          >
            Next
          </button>
          <Link href="/contribute/directory" className="quiet-link">
            Place not listed? Suggest it
          </Link>
        </>
      )}
      {step === "dish" && (
        <>
          <h1>What did you eat?</h1>
          <p>Pick a familiar dish or search for something else.</p>
          {placeContext}
          <label className="wizard-label">
            Search dishes
            <input
              className="wizard-input"
              value={dishQuery}
              onChange={(event) => {
                setDishQuery(event.target.value);
                setDishes([]);
                setCheckedDishQuery("");
                setDish(null);
              }}
              placeholder="Tonkotsu ramen, gyoza…"
            />
          </label>
          <div className="preset-grid">
            {choices.map((choice) => (
              <button
                key={choice.name}
                type="button"
                disabled={busy}
                className={`preset-card ${dish?.name === choice.name ? "selected" : ""}`}
                onClick={() => {
                  chooseDish(choice);
                }}
              >
                <DishPresetArt name={choice.name} />
                <strong>{choice.name}</strong>
              </button>
            ))}
          </div>
          {dishQuery.trim() &&
            checkedDishQuery === normalize(dishQuery) &&
            !loading &&
            dishes.length === 0 && (
              <button
                className="button button-secondary"
                type="button"
                disabled={busy || Boolean(message)}
                onClick={() => {
                  chooseDish({ name: dishQuery.trim() });
                }}
              >
                Suggest {dishQuery.trim()}
              </button>
            )}
          <div className="wizard-footer">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setStep("place");
              }}
            >
              Back
            </button>
            <button
              className="button button-primary"
              type="button"
              disabled={!dish || busy}
              onClick={() => void continueDish()}
            >
              Next
            </button>
          </div>
        </>
      )}
      {step === "menu" && dish && (
        <>
          <h1>What was it called?</h1>
          <p>Use the exact name on the restaurant’s menu.</p>
          {placeContext}
          <div className="wizard-dish-thumb">
            <DishPresetArt name={dish.name} />
            <strong>{dish.name}</strong>
          </div>
          <label className="wizard-label">
            Menu name
            <input
              className="wizard-input"
              value={menuName}
              onChange={(event) => {
                setMenuName(event.target.value);
                setCheckedName("");
                setMatches([]);
              }}
            />
          </label>
          <p className="wizard-hint">We check this location as you type.</p>
          {checkedName === normalize(menuName) && menuName.trim() && (
            <div className={duplicate ? "wizard-notice" : "wizard-positive"}>
              {duplicate
                ? "We found this dish at this location!"
                : currentMatch
                  ? "This dish is known at another location. Add it here."
                  : "✓ Looks like a new menu item."}
            </div>
          )}
          {matches
            .filter((item) => item !== currentMatch)
            .map((item) => (
              <button
                type="button"
                key={item.id}
                className="wizard-row"
                onClick={() => {
                  setMenuName(item.name);
                  setCheckedName("");
                }}
              >
                <span>Did you mean {item.name}?</span>
              </button>
            ))}
          {duplicate && currentMatch ? (
            <Link className="button button-primary" href={reviewHref(currentMatch)}>
              View dish & review
            </Link>
          ) : (
            <div className="wizard-footer">
              <button
                className="button button-secondary"
                onClick={() => {
                  setStep("dish");
                }}
                type="button"
              >
                Back
              </button>
              <button
                className="button button-primary"
                disabled={loading || !menuName.trim() || checkedName !== normalize(menuName)}
                type="button"
                onClick={() => {
                  setStep("confirm");
                }}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
      {step === "confirm" && dish && place && (
        <>
          <h1>Ready to add it?</h1>
          <p>Check the details before submitting.</p>
          <div className="wizard-summary">
            <div className="wizard-dish-thumb">
              <DishPresetArt name={dish.name} />
              <div>
                <strong>{menuName}</strong>
                <small>{dish.name}</small>
              </div>
            </div>
            {placeContext}
            <div>
              <small>Menu name</small>
              <strong>{menuName}</strong>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setStep("menu");
                }}
              >
                Edit
              </button>
            </div>
          </div>
          <label className="wizard-label">
            Price (optional)
            <input
              className="wizard-input"
              inputMode="decimal"
              value={price}
              placeholder="e.g. 16.50"
              onChange={(event) => {
                setPrice(event.target.value);
              }}
            />
          </label>
          <p className="wizard-hint">You can leave this blank.</p>
          <div className="wizard-footer">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setStep("menu");
              }}
            >
              Back
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={busy}
              onClick={() => void submit()}
            >
              Add dish
            </button>
          </div>
        </>
      )}
      {step === "success" && saved && dish && (
        <div className="wizard-success">
          <span className="success-check">✓</span>
          <h1>Dish added!</h1>
          <p>Thanks for helping someone find their next great bite.</p>
          <DishPresetArt name={dish.name} />
          <h2>{saved.name}</h2>
          <p>
            {place?.restaurant.name} · {place?.location.name}
          </p>
          <span className="wizard-positive">Submitted for a directory check</span>
          <Link className="button button-primary" href={reviewHref(saved)}>
            Review this dish
          </Link>
          <Link className="quiet-link" href="/dishes">
            Done
          </Link>
        </div>
      )}
      <p role="status" aria-live="polite" className="wizard-hint">
        {busy || loading ? "Checking…" : message}
      </p>
    </section>
  );
}

export function PlaceResults({
  restaurant,
  selectedId,
  onChoose
}: {
  restaurant: MenuItemTarget;
  selectedId: string | undefined;
  onChoose: (place: Place) => void;
}) {
  const heading = useId();
  if (!restaurant.locations.length) return null;
  const choices = restaurant.locations.map((location) => (
    <button
      className={`wizard-row ${selectedId === location.id ? "selected" : ""}`}
      key={location.id}
      type="button"
      aria-pressed={selectedId === location.id}
      onClick={() => {
        onChoose({ restaurant, location });
      }}
    >
      <span>
        <strong>{restaurant.chainCandidate ? location.name : restaurant.name}</strong>
        <small>
          {!restaurant.chainCandidate && location.name}
          {location.address &&
            (restaurant.chainCandidate ? location.address : ` · ${location.address}`)}
        </small>
      </span>
      {location.distanceMiles !== undefined && (
        <small>{location.distanceMiles.toFixed(1)} mi</small>
      )}
      <span aria-hidden="true">›</span>
    </button>
  ));
  if (!restaurant.chainCandidate) return choices;
  return (
    <div className="wizard-list" role="group" aria-labelledby={heading}>
      <div id={heading}>
        <strong>{restaurant.name}</strong> · Multiple nearby locations
      </div>
      {choices}
    </div>
  );
}
