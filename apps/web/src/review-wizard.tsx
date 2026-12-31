"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CreateDishReviewInputSchema,
  reviewSignals,
  type DishReviewDto,
  type DishReviewTarget,
  type DishReviewTargetDetails,
  type MenuItemDto,
  type MenuItemTarget,
  type ReviewRatings
} from "@tasteapp/contracts";
import { findRestaurants, findExistingMenuItems } from "../app/contribute/menu-item-actions";
import {
  resolveReviewTarget,
  submitReview,
  correctReview,
  removeReview,
  listMyReviews
} from "../app/reviews/new/actions";

export function ReviewWizard({ initialTarget }: { initialTarget?: DishReviewTarget }) {
  const [target, setTarget] = useState<DishReviewTargetDetails | null>(null);
  const [step, setStep] = useState(0);
  const [ratings, setRatings] = useState<Partial<ReviewRatings>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<DishReviewDto[] | null>(null);
  const [details, setDetails] = useState<Record<string, DishReviewTargetDetails>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const submissionId = useRef<string | null>(null);
  const [restaurantQuery, setRestaurantQuery] = useState("");
  const [restaurants, setRestaurants] = useState<MenuItemTarget[]>([]);
  const [restaurant, setRestaurant] = useState<MenuItemTarget | null>(null);
  const [dishQuery, setDishQuery] = useState("");
  const [dishes, setDishes] = useState<MenuItemDto[]>([]);
  const [dish, setDish] = useState<MenuItemDto | null>(null);

  useEffect(() => {
    if (!initialTarget) return;
    let cancelled = false;
    void resolveReviewTarget(initialTarget)
      .then((result) => {
        if (!cancelled) setTarget(result);
      })
      .catch(() => {
        if (!cancelled) setMessage("This dish or location is unavailable. Choose another below.");
      });
    return () => {
      cancelled = true;
    };
  }, [initialTarget]);
  useEffect(() => {
    if (target || restaurant || !restaurantQuery.trim()) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void findRestaurants(restaurantQuery)
        .then((results) => {
          if (!cancelled) setRestaurants(results);
        })
        .catch(() => {
          if (!cancelled) setMessage("Couldn’t find restaurants. Try again.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [restaurant, restaurantQuery, target]);
  useEffect(() => {
    if (target || !restaurant || !dishQuery.trim()) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void findExistingMenuItems(restaurant.id, dishQuery)
        .then((results) => {
          if (!cancelled) setDishes(results);
        })
        .catch(() => {
          if (!cancelled) setMessage("Couldn’t find menu items. Try again.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [restaurant, dishQuery, target]);
  async function chooseTarget(next: DishReviewTarget) {
    setBusy(true);
    setMessage("");
    try {
      setTarget(await resolveReviewTarget(next));
      setStep(0);
    } catch {
      setMessage("This dish is unavailable at that location.");
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!target || busy) return;
    submissionId.current ??= crypto.randomUUID();
    const input = CreateDishReviewInputSchema.safeParse({
      restaurantDishId: target.restaurantDishId,
      locationId: target.locationId,
      ...ratings,
      note: note.trim() || undefined,
      submissionId: submissionId.current
    });
    if (!input.success) {
      setMessage("Complete all five ratings.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (editing)
        await correctReview(editing, {
          ...ratings,
          locationId: target.locationId,
          note: note.trim() || null
        });
      else if (!(await submitReview(input.data))) {
        setMessage(
          "This visit already has a review with different details. Check My reviews to edit it."
        );
        return;
      }
      setDone(true);
    } catch {
      setMessage("Couldn’t save your review. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function showHistory() {
    setBusy(true);
    setMessage("");
    try {
      const entries = await listMyReviews();
      const resolved = await Promise.all(
        entries.map(async (entry) => {
          try {
            return [
              entry.id,
              await resolveReviewTarget({
                restaurantDishId: entry.restaurantDishId,
                locationId: entry.locationId
              })
            ] as const;
          } catch {
            return null;
          }
        })
      );
      setDetails(Object.fromEntries(resolved.filter((detail) => detail !== null)));
      setHistory(entries);
      setDone(false);
    } catch {
      setMessage("Couldn’t load your reviews.");
    } finally {
      setBusy(false);
    }
  }
  function startEdit(entry: DishReviewDto) {
    const selected = details[entry.id];
    if (!selected) return;
    setEditing(entry.id);
    setTarget(selected);
    setRatings({
      taste: entry.taste,
      value: entry.value,
      portion: entry.portion,
      temperature: entry.temperature,
      ingredientQuality: entry.ingredientQuality
    });
    setNote(entry.note ?? "");
    setStep(0);
    setHistory(null);
  }
  async function deleteEntry(id: string) {
    if (busy || !window.confirm("Delete this review?")) return;
    setBusy(true);
    setMessage("");
    try {
      await removeReview(id);
      setHistory((entries) => entries?.filter((entry) => entry.id !== id) ?? null);
    } catch {
      setMessage("Couldn’t delete the review.");
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    setHistory(null);
    setTarget(null);
    setEditing(null);
    setRatings({});
    setNote("");
    setStep(0);
    setDone(false);
    setRestaurant(null);
    setDish(null);
    setRestaurantQuery("");
    setDishQuery("");
    setRestaurants([]);
    setDishes([]);
    setMessage("");
    submissionId.current = null;
  }
  const signal = reviewSignals[step];
  return (
    <section className="contribution-wizard" aria-label="Dish review">
      {history ? (
        <>
          <h1>My reviews</h1>
          {history.length === 0 && <p>Your past visits will appear here.</p>}
          {history.map((entry) => (
            <article key={entry.id} className="wizard-summary">
              <strong>{details[entry.id]?.name ?? "Dish unavailable"}</strong>
              <small>
                {details[entry.id]?.restaurant} · {details[entry.id]?.location}
              </small>
              <p>
                {new Date(entry.createdAt).toLocaleDateString()} · Taste {entry.taste}/5
              </p>
              {entry.note && <p>{entry.note}</p>}
              <div className="wizard-footer">
                <button
                  className="button button-secondary"
                  disabled={busy || !details[entry.id]}
                  onClick={() => {
                    startEdit(entry);
                  }}
                >
                  Edit
                </button>
                <button
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => void deleteEntry(entry.id)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
          <button className="button button-primary" onClick={reset}>
            Review a dish
          </button>
        </>
      ) : done ? (
        <div className="wizard-success">
          <span className="success-check">✓</span>
          <h1>Review saved!</h1>
          <p>Thanks for sharing your bite with the next diner.</p>
          <button className="button button-primary" onClick={() => void showHistory()}>
            My reviews
          </button>
          <Link className="quiet-link" href="/dishes">
            Done
          </Link>
        </div>
      ) : !target ? (
        <>
          <h1>What did you eat?</h1>
          <p>Find the dish and its location to get started.</p>
          {!restaurant ? (
            <>
              <label className="wizard-label">
                Find restaurant
                <input
                  className="wizard-input"
                  value={restaurantQuery}
                  onChange={(event) => {
                    setRestaurantQuery(event.target.value);
                    setRestaurants([]);
                  }}
                />
              </label>
              {restaurants.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="wizard-row"
                  onClick={() => {
                    setRestaurant(item);
                    setDishQuery("");
                    setDishes([]);
                  }}
                >
                  {item.name}
                </button>
              ))}
            </>
          ) : (
            <>
              <div className="contribution-context">
                <strong>{restaurant.name}</strong>
                <button
                  className="text-button"
                  onClick={() => {
                    setRestaurant(null);
                    setDish(null);
                  }}
                >
                  Change
                </button>
              </div>
              <label className="wizard-label">
                Find menu item
                <input
                  className="wizard-input"
                  value={dishQuery}
                  onChange={(event) => {
                    setDishQuery(event.target.value);
                    setDishes([]);
                    setDish(null);
                  }}
                />
              </label>
              {dishes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`wizard-row ${dish?.id === item.id ? "selected" : ""}`}
                  onClick={() => {
                    setDish(item);
                  }}
                >
                  {item.name}
                </button>
              ))}
              {dish && (
                <>
                  <h2>Which location?</h2>
                  {restaurant.locations
                    .filter((place) =>
                      dish.locations.some((entry) => entry.locationId === place.id)
                    )
                    .map((place) => (
                      <button
                        key={place.id}
                        className="wizard-row"
                        disabled={busy}
                        onClick={() =>
                          void chooseTarget({
                            restaurantDishId: dish.restaurantDishId,
                            locationId: place.id
                          })
                        }
                      >
                        {place.name} · {place.address}
                      </button>
                    ))}
                </>
              )}
            </>
          )}
          <Link href="/contribute" className="quiet-link">
            Missing dish? Add it
          </Link>
          <button className="text-button" disabled={busy} onClick={() => void showHistory()}>
            My reviews
          </button>
        </>
      ) : (
        <>
          <div className="wizard-progress" aria-label={`Step ${String(step + 1)} of 6`}>
            <span style={{ width: `${String(((step + 1) / 6) * 100)}%` }} />
          </div>
          <div className="contribution-context">
            <div>
              <strong>{target.name}</strong>
              <small>
                {target.restaurant} · {target.location}
              </small>
            </div>
          </div>
          {editing && target.locations.length > 1 && (
            <label className="wizard-label">
              Serving location
              <select
                className="wizard-input"
                value={target.locationId}
                disabled={busy}
                onChange={(event) => {
                  const location = target.locations.find((item) => item.id === event.target.value);
                  if (location)
                    setTarget({ ...target, locationId: location.id, location: location.name });
                }}
              >
                {target.locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {signal ? (
            <>
              <h1>{signal.title}</h1>
              <div className="review-score-row" role="group" aria-label={signal.title}>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    aria-pressed={ratings[signal.key] === rating}
                    className={`review-score ${ratings[signal.key] === rating ? "selected" : ""}`}
                    onClick={() => {
                      setRatings((previous) => ({ ...previous, [signal.key]: rating }));
                    }}
                  >
                    {rating}
                  </button>
                ))}
              </div>
              <div className="review-score-labels">
                <span>{signal.low}</span>
                <span>{signal.high}</span>
              </div>
            </>
          ) : (
            <>
              <h1>Anything else about the food?</h1>
              <label className="wizard-label">
                Optional note
                <textarea
                  className="wizard-input"
                  value={note}
                  maxLength={2000}
                  onChange={(event) => {
                    setNote(event.target.value);
                  }}
                  placeholder="What made this bite memorable?"
                />
              </label>
            </>
          )}
          <div className="wizard-footer">
            <button
              className="button button-secondary"
              disabled={busy}
              onClick={() => {
                if (step === 0) reset();
                else setStep(step - 1);
              }}
            >
              Back
            </button>
            <button
              className="button button-primary"
              disabled={busy || (signal !== undefined && ratings[signal.key] === undefined)}
              onClick={() => {
                if (signal) setStep(step + 1);
                else void submit();
              }}
            >
              {signal ? "Next" : editing ? "Save changes" : "Post review"}
            </button>
          </div>
        </>
      )}
      {message && target && !history && !done && (
        <button className="text-button" disabled={busy} onClick={() => void showHistory()}>
          My reviews
        </button>
      )}
      <p role="status" className="wizard-hint">
        {busy ? "One moment…" : message}
      </p>
    </section>
  );
}
