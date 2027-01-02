import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType
} from "react-native";
import {
  buildMenuItemLocationFacts,
  type CanonicalDish,
  type MenuItemDto,
  type MenuItemTarget,
  type MenuItemTargetOptions
} from "@tasteapp/contracts";
import { createMobileMenuItemClient, placeOptions } from "./menu-item-contribution";

// Metro's static asset references are required for native bundles.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ramen = require("../assets/dish-presets/ramen.webp") as ImageSourcePropType;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const gyoza = require("../assets/dish-presets/gyoza.webp") as ImageSourcePropType;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const grid = require("../assets/dish-presets/food-grid.png") as ImageSourcePropType;
const presets = [
  { name: "Tonkotsu ramen", image: ramen },
  { name: "Gyoza", image: gyoza },
  { name: "Chicken karaage", image: grid, quadrant: 0 },
  { name: "Katsu curry", image: grid, quadrant: 1 },
  { name: "Miso ramen", image: grid, quadrant: 2 },
  { name: "Matcha ice cream", image: grid, quadrant: 3 }
];
const normalized = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
export type MobileReviewTarget = {
  restaurantDishId: string;
  locationId: string;
  name: string;
  restaurant: string;
  location: string;
};
type Place = { restaurant: MenuItemTarget; location: MenuItemTarget["locations"][number] };
type Dish = { id?: string; name: string };

export function MenuItemPanel({
  getAuthToken,
  origin,
  initialPlace,
  initialDish,
  onClose,
  onReview,
  onOriginChange
}: {
  getAuthToken?: () => Promise<string | null>;
  origin?: MenuItemTargetOptions["origin"];
  initialPlace?: Place;
  initialDish?: Dish;
  onClose?: () => void;
  onReview?: (target: MobileReviewTarget) => void;
  onOriginChange?: (origin: NonNullable<MenuItemTargetOptions["origin"]>) => void;
}) {
  const [step, setStep] = useState<"place" | "dish" | "menu" | "confirm" | "success">(
    initialPlace ? (initialDish ? "menu" : "dish") : "place"
  );
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [areaLabel, setAreaLabel] = useState("");
  const [checkedDish, setCheckedDish] = useState("");
  const [places, setPlaces] = useState<MenuItemTarget[]>([]);
  const [place, setPlace] = useState<Place | null>(initialPlace ?? null);
  const [dishQuery, setDishQuery] = useState("");
  const [dishes, setDishes] = useState<CanonicalDish[]>([]);
  const [dish, setDish] = useState<Dish | null>(initialDish ?? null);
  const [name, setName] = useState(initialDish?.name ?? "");
  const [matches, setMatches] = useState<MenuItemDto[]>([]);
  const [checked, setChecked] = useState("");
  const [price, setPrice] = useState("");
  const [saved, setSaved] = useState<MenuItemDto | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useMemo(
    () => createMobileMenuItemClient(process.env.EXPO_PUBLIC_TASTEAPP_API_URL, getAuthToken),
    [getAuthToken]
  );
  useEffect(() => {
    if (step !== "place" || (!query.trim() && !origin)) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void client
        .restaurants(query, { origin })
        .then((result) => {
          if (!cancelled) {
            setPlaces(result);
            setMessage(result.length ? "" : "No matching places.");
          }
        })
        .catch(() => {
          if (!cancelled) setMessage("Couldn’t load places.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [step, query, origin, client]);
  useEffect(() => {
    if (step !== "dish" || !dishQuery.trim()) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void client
        .canonicalDishes(dishQuery)
        .then((result) => {
          if (!cancelled) {
            setDishes(result);
            setCheckedDish(normalized(dishQuery));
          }
        })
        .catch(() => {
          if (!cancelled) setMessage("Couldn’t load dish types.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [step, dishQuery, client]);
  useEffect(() => {
    if (step !== "menu" || !place || !name.trim()) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void client
        .suggestions(place.restaurant.id, name)
        .then((result) => {
          if (!cancelled) {
            setMatches(result);
            setChecked(normalized(name));
          }
        })
        .catch(() => {
          if (!cancelled) setMessage("Couldn’t check the menu.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [step, place, name, client]);
  const same = matches.find(
    (item) => normalized(item.name) === normalized(name) && item.canonicalDishId === dish?.id
  );
  const duplicate = same?.locations.some((item) => item.locationId === place?.location.id);
  async function resolveArea() {
    if (!area.trim() || !onOriginChange) return;
    setBusy(true);
    try {
      const result = await client.previewAddress(area);
      if (result.status !== "matched" || !result.coordinates) {
        setMessage("Couldn’t resolve that area. Try another city or ZIP code.");
        return;
      }
      onOriginChange(result.coordinates);
      setAreaLabel(result.address);
      setQuery("");
      setPlace(null);
      setMessage("");
    } catch {
      setMessage("Area search unavailable. Search by restaurant name instead.");
    } finally {
      setBusy(false);
    }
  }
  function field(
    label: string,
    value: string,
    change: (value: string) => void,
    keyboardType: "default" | "decimal-pad" = "default"
  ) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          style={styles.input}
          value={value}
          onChangeText={change}
          editable={!busy}
          keyboardType={keyboardType}
        />
      </View>
    );
  }
  function choice(label: string, press: () => void, selected = false, disabled = false) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: busy || disabled }}
        disabled={busy || disabled}
        onPress={press}
        style={[styles.choice, selected && styles.selected, (busy || disabled) && styles.disabled]}
      >
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    );
  }
  function choose(next: Dish) {
    setDish(next);
    setName(next.name);
    setChecked("");
    setMatches([]);
  }
  async function resolveDish() {
    if (!dish) return;
    setBusy(true);
    try {
      const match = dish.id
        ? dish
        : ((await client.canonicalDishes(dish.name)).find(
            (entry) => normalized(entry.name) === normalized(dish.name)
          ) ?? dish);
      choose(match);
      setStep("menu");
    } catch {
      setMessage("Unable to check dish type.");
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!place || !dish || busy) return;
    setBusy(true);
    try {
      const facts = buildMenuItemLocationFacts({
        locationId: place.location.id,
        active: true,
        price,
        maxPrice: "",
        currency: "USD",
        lastSeen: ""
      });
      if (!facts) return;
      const type = dish.id ? dish : await client.createDishType(dish.name);
      setDish(type);
      if (!type.id) return;
      const recent = await client.suggestions(place.restaurant.id, name);
      const match = recent.find(
        (entry) => normalized(entry.name) === normalized(name) && entry.canonicalDishId === type.id
      );
      if (match?.locations.some((entry) => entry.locationId === place.location.id)) {
        setMatches(recent);
        setChecked(normalized(name));
        setStep("menu");
        return;
      }
      const result = match
        ? await client.submitLocation(match.id, facts)
        : await client.create({
            restaurantId: place.restaurant.id,
            canonicalDishId: type.id,
            name,
            location: facts
          });
      setSaved(result);
      setStep("success");
    } catch {
      setMessage("Unable to add the dish. Try again.");
    } finally {
      setBusy(false);
    }
  }
  function review(item: MenuItemDto) {
    if (place)
      onReview?.({
        restaurantDishId: item.restaurantDishId,
        locationId: place.location.id,
        name: item.name,
        restaurant: place.restaurant.name,
        location: place.location.name
      });
  }
  const art = (dishName: string) => {
    const preset = presets.find((p) => normalized(p.name) === normalized(dishName));
    return preset ? (
      <View style={styles.art}>
        <Image
          source={preset.image}
          resizeMode="contain"
          style={
            preset.quadrant === undefined
              ? styles.image
              : [
                  styles.sprite,
                  {
                    left: preset.quadrant % 2 === 0 ? 0 : "-100%",
                    top: preset.quadrant < 2 ? 0 : "-100%"
                  }
                ]
          }
        />
      </View>
    ) : (
      <View style={styles.art}>
        <Text style={styles.heading}>🍽</Text>
      </View>
    );
  };
  return (
    <View style={styles.panel}>
      {step !== "success" && (
        <Text style={styles.progress}>
          ADD A DISH · {step === "place" || step === "dish" ? 1 : step === "menu" ? 2 : 3} of 3
        </Text>
      )}
      {step === "place" && (
        <>
          <Text style={styles.heading}>Where did you eat?</Text>
          {onOriginChange && (
            <>
              {field("Search area (city or ZIP code)", area, setArea)}
              {choice("Find nearby locations", () => void resolveArea(), false, !area.trim())}
              {areaLabel ? (
                <Text>{areaLabel}</Text>
              ) : origin ? (
                <Text>Near your search location</Text>
              ) : null}
            </>
          )}
          {field("Search restaurant or location", query, setQuery)}
          {places.map((restaurant) => {
            const { heading, choices } = placeOptions(restaurant);
            if (!choices.length) return null;
            return (
              <View key={restaurant.id} style={styles.field}>
                {heading && (
                  <Text accessibilityRole="header" style={styles.label}>
                    {heading}
                  </Text>
                )}
                {choices.map(({ location, label }) => (
                  <View key={location.id}>
                    {choice(
                      label,
                      () => {
                        setPlace({ restaurant, location });
                      },
                      place?.location.id === location.id
                    )}
                  </View>
                ))}
              </View>
            );
          })}
          {choice(
            "Next",
            () => {
              setStep(initialDish ? "menu" : "dish");
            },
            false,
            !place
          )}
        </>
      )}
      {step === "dish" && (
        <>
          <Text style={styles.heading}>What did you eat?</Text>
          {place && (
            <Text style={styles.label}>
              {place.restaurant.name} · {place.location.name}
            </Text>
          )}
          {field("Search dishes", dishQuery, (value) => {
            setDishQuery(value);
            setDishes([]);
            setCheckedDish("");
            setDish(null);
          })}
          <View style={styles.grid}>
            {(dishQuery.trim() ? dishes : presets).map((option) => (
              <Pressable
                key={option.name}
                accessibilityRole="button"
                accessibilityState={{ selected: dish?.name === option.name }}
                style={[styles.card, dish?.name === option.name && styles.selected]}
                onPress={() => {
                  choose(option);
                }}
              >
                {art(option.name)}
                <Text style={styles.label}>{option.name}</Text>
              </Pressable>
            ))}
          </View>
          {dishQuery.trim() &&
            checkedDish === normalized(dishQuery) &&
            dishes.length === 0 &&
            choice(`Suggest ${dishQuery}`, () => {
              choose({ name: dishQuery.trim() });
            })}
          {choice("Back", () => {
            setStep("place");
          })}
          {choice("Next", () => void resolveDish(), false, !dish)}
        </>
      )}
      {step === "menu" && (
        <>
          <Text style={styles.heading}>What was it called?</Text>
          {dish && <Text style={styles.label}>{dish.name}</Text>}
          {field("Menu name", name, (value) => {
            setName(value);
            setChecked("");
            setMatches([]);
          })}
          <Text>
            {duplicate
              ? "We found this dish at this location!"
              : checked === normalized(name)
                ? "Looks like a new menu item."
                : "We’ll check as you type."}
          </Text>
          {duplicate && same
            ? onReview
              ? choice("View dish & review", () => {
                  review(same);
                })
              : choice("Choose a different name", () => {
                  setName("");
                  setChecked("");
                })
            : choice(
                "Next",
                () => {
                  setStep("confirm");
                },
                false,
                !name.trim() || checked !== normalized(name)
              )}
          {choice("Back", () => {
            setStep("dish");
          })}
        </>
      )}
      {step === "confirm" && (
        <>
          <Text style={styles.heading}>Ready to add it?</Text>
          {dish && art(dish.name)}
          <Text style={styles.label}>
            {name} · {place?.restaurant.name} · {place?.location.name}
          </Text>
          {field("Price (optional)", price, setPrice, "decimal-pad")}
          {choice("Back", () => {
            setStep("menu");
          })}
          {choice("Add dish", () => void submit())}
        </>
      )}
      {step === "success" && saved && (
        <>
          <Text style={styles.heading}>Dish added!</Text>
          {dish && art(dish.name)}
          <Text>{saved.name} · Submitted for a directory check</Text>
          {onReview &&
            choice("Review this dish", () => {
              review(saved);
            })}
          {choice("Done", () => {
            if (onClose) onClose();
            else setStep("place");
          })}
        </>
      )}
      <Text accessibilityLiveRegion="polite">{busy ? "Checking…" : message}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: { backgroundColor: "#fff9f4", borderRadius: 20, padding: 18, gap: 13 },
  heading: { fontSize: 26, fontWeight: "800", color: "#211c18" },
  progress: { fontSize: 12, fontWeight: "700", color: "#b83d37" },
  field: { gap: 6 },
  label: { fontSize: 14, color: "#211c18", fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: "#d9c9bc",
    borderRadius: 13,
    minHeight: 48,
    padding: 12,
    color: "#211c18",
    backgroundColor: "white"
  },
  choice: {
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#e9ded5",
    minHeight: 48,
    padding: 12,
    justifyContent: "center",
    backgroundColor: "white"
  },
  selected: { borderColor: "#b83d37", borderWidth: 2, backgroundColor: "#fff4ef" },
  disabled: { opacity: 0.5 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: {
    width: "48%",
    padding: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e9ded5",
    backgroundColor: "white",
    gap: 5
  },
  art: {
    height: 100,
    overflow: "hidden",
    backgroundColor: "#fff5ed",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  image: { width: "100%", height: "100%" },
  sprite: { position: "absolute", width: "200%", height: "200%" }
});
