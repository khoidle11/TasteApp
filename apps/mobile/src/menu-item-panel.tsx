import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  buildMenuItemLocationFacts,
  type CanonicalDish,
  type MenuItemDto,
  type MenuItemTarget
} from "@tasteapp/contracts";
import { createMobileMenuItemClient } from "./menu-item-contribution";

export function MenuItemPanel({ getAuthToken }: { getAuthToken?: () => Promise<string | null> }) {
  const [restaurantQuery, setRestaurantQuery] = useState("");
  const [restaurants, setRestaurants] = useState<MenuItemTarget[]>([]);
  const [restaurant, setRestaurant] = useState<MenuItemTarget | null>(null);
  const [name, setName] = useState("");
  const [suggestions, setSuggestions] = useState<MenuItemDto[]>([]);
  const [checked, setChecked] = useState(false);
  const [existing, setExisting] = useState<MenuItemDto | null>(null);
  const [createNew, setCreateNew] = useState(false);
  const [dishQuery, setDishQuery] = useState("");
  const [dishes, setDishes] = useState<CanonicalDish[]>([]);
  const [dish, setDish] = useState<CanonicalDish | null>(null);
  const [locationId, setLocationId] = useState("");
  const [active, setActive] = useState(true);
  const [price, setPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [lastSeen, setLastSeen] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const client = createMobileMenuItemClient(process.env.EXPO_PUBLIC_TASTEAPP_API_URL, getAuthToken);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch {
      setMessage("Unable to complete the request. Check your details or sign in again and retry.");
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
  function chooseLocation(id: string) {
    setLocationId(id);
    const found = existing?.locations.find((item) => item.locationId === id);
    const facts = found?.pendingProposal ?? found;
    setActive(facts?.active ?? true);
    setPrice(facts?.priceMinMinor == null ? "" : (facts.priceMinMinor / 100).toFixed(2));
    setMaxPrice(facts?.priceMaxMinor == null ? "" : (facts.priceMaxMinor / 100).toFixed(2));
    setCurrency(facts?.currency ?? "USD");
    setLastSeen(facts?.lastSeenAt?.slice(0, 10) ?? "");
  }
  function submit() {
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
      if (existing && location) result = await client.submitLocation(existing.id, location);
      else if (createNew && dish)
        result = await client.create({
          restaurantId: restaurant.id,
          canonicalDishId: dish.id,
          name,
          location
        });
      else return;
      setMessage(`Thanks! Your contribution for ${result.name} is waiting for review.`);
      setName("");
      resetMenu();
      chooseLocation("");
    });
  }
  function field(
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    keyboardType: "default" | "decimal-pad" = "default"
  ) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          style={styles.input}
          value={value}
          editable={!busy}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
        />
      </View>
    );
  }
  function choice(label: string, onPress: () => void, selected = false, disabled = false) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: busy || disabled }}
        disabled={busy || disabled}
        onPress={onPress}
        style={[styles.choice, selected && styles.selected, (busy || disabled) && styles.disabled]}
      >
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>Add or update a Menu Item</Text>
      {field("Restaurant name", restaurantQuery, (value) => {
        setRestaurantQuery(value);
        setRestaurant(null);
        setRestaurants([]);
        chooseLocation("");
        resetMenu();
      })}
      {choice(
        "Find restaurants",
        () =>
          void run(async () => {
            const results = await client.restaurants(restaurantQuery);
            setRestaurants(results);
            if (!results.length) setMessage("No matching restaurants found.");
          }),
        false,
        !restaurantQuery.trim()
      )}
      {restaurants.map((item) => (
        <View key={item.id}>
          {choice(
            item.name,
            () => {
              setRestaurant(item);
              chooseLocation("");
              resetMenu();
            },
            restaurant?.id === item.id
          )}
        </View>
      ))}
      {restaurant && (
        <>
          {field("Actual menu name", name, (value) => {
            setName(value);
            resetMenu();
          })}
          {choice(
            "Check for existing dishes",
            () =>
              void run(async () => {
                const matches = await client.suggestions(restaurant.id, name);
                setSuggestions(matches);
                setCreateNew(matches.length === 0);
                setExisting(null);
                chooseLocation("");
                setChecked(true);
              }),
            false,
            !name.trim()
          )}
        </>
      )}
      {checked && (
        <>
          {suggestions.map((item) => (
            <View key={item.id}>
              {choice(
                `Use ${item.name}`,
                () => {
                  setExisting(item);
                  setCreateNew(false);
                  chooseLocation("");
                },
                existing?.id === item.id
              )}
            </View>
          ))}
          {choice(
            "Add a different Menu Item",
            () => {
              setExisting(null);
              setCreateNew(true);
              chooseLocation("");
            },
            createNew
          )}
          {suggestions.length === 0 && <Text>No existing Menu Items found.</Text>}
          {createNew && (
            <>
              {field("Canonical Dish name", dishQuery, (value) => {
                setDishQuery(value);
                setDishes([]);
                setDish(null);
              })}
              {choice(
                "Find dishes",
                () =>
                  void run(async () => {
                    const results = await client.canonicalDishes(dishQuery);
                    setDishes(results);
                    if (!results.length) setMessage("No matching Canonical Dishes found.");
                  }),
                false,
                !dishQuery.trim()
              )}
              {dishes.map((item) => (
                <View key={item.id}>
                  {choice(
                    item.name,
                    () => {
                      setDish(item);
                    },
                    dish?.id === item.id
                  )}
                </View>
              ))}
            </>
          )}
        </>
      )}
      {restaurant && checked && (existing !== null || (createNew && dish !== null)) && (
        <>
          <Text style={styles.label}>Serving Location</Text>
          {!existing &&
            choice(
              "Location not known yet",
              () => {
                chooseLocation("");
              },
              !locationId
            )}
          {restaurant.locations.map((item) => (
            <View key={item.id}>
              {choice(
                item.address ? `${item.name} · ${item.address}` : item.name,
                () => {
                  chooseLocation(item.id);
                },
                locationId === item.id
              )}
            </View>
          ))}
          {locationId ? (
            <>
              {choice(
                active ? "Currently served · Yes" : "Currently served · No",
                () => {
                  setActive(!active);
                },
                active
              )}
              {field("Last-known price", price, setPrice, "decimal-pad")}
              {field("Maximum price (optional)", maxPrice, setMaxPrice, "decimal-pad")}
              {field("Currency", currency, setCurrency)}
              {field("Last seen (YYYY-MM-DD, optional)", lastSeen, setLastSeen)}
            </>
          ) : null}
          {choice("Submit for review", submit, false, Boolean(existing && !locationId))}
        </>
      )}
      <Text accessibilityLiveRegion="polite">{busy ? "Working…" : message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: "#fff", borderRadius: 20, padding: 18, gap: 12 },
  heading: { fontSize: 21, fontWeight: "700", color: "#2e251f" },
  field: { gap: 5 },
  label: { fontSize: 15, color: "#2e251f", fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: "#cfc5bd",
    borderRadius: 12,
    minHeight: 46,
    padding: 12,
    color: "#2e251f"
  },
  choice: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cfc5bd",
    minHeight: 46,
    padding: 12,
    justifyContent: "center"
  },
  selected: { backgroundColor: "#fce3db", borderColor: "#b85338" },
  disabled: { opacity: 0.5 }
});
