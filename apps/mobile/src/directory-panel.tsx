import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  buildMenuItemLocationFacts,
  type AddressPreview,
  type LocationKind,
  type MenuItemDto,
  type MenuItemTarget,
  type MenuItemTargetOptions
} from "@tasteapp/contracts";
import { createMobileMenuItemClient } from "./menu-item-contribution";

type Mode = "new-restaurant" | "add-location" | "restaurant-correction" | "menu-correction";
export function DirectoryPanel({
  getAuthToken,
  origin
}: {
  getAuthToken?: () => Promise<string | null>;
  origin?: MenuItemTargetOptions["origin"];
}) {
  const client = useMemo(
    () => createMobileMenuItemClient(process.env.EXPO_PUBLIC_TASTEAPP_API_URL, getAuthToken),
    [getAuthToken]
  );
  const [mode, setMode] = useState<Mode | null>(null);
  const [query, setQuery] = useState("");
  const [targets, setTargets] = useState<MenuItemTarget[]>([]);
  const [restaurant, setRestaurant] = useState<MenuItemTarget | null>(null);
  const [locationId, setLocationId] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [kind, setKind] = useState<LocationKind>("STANDALONE");
  const [menuQuery, setMenuQuery] = useState("");
  const [items, setItems] = useState<MenuItemDto[]>([]);
  const [item, setItem] = useState<MenuItemDto | null>(null);
  const [price, setPrice] = useState("");
  const [active, setActive] = useState(true);
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [preview, setPreview] = useState<AddressPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!mode || mode === "new-restaurant" || (!query.trim() && !origin)) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void client
        .restaurants(query, { origin })
        .then((result) => {
          if (!cancelled) setTargets(result);
        })
        .catch(() => {
          if (!cancelled) setMessage("Unable to load places.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [client, mode, query, origin]);
  useEffect(() => {
    if (mode !== "menu-correction" || !restaurant || !menuQuery.trim()) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void client
        .suggestions(restaurant.id, menuQuery)
        .then((result) => {
          if (!cancelled) setItems(result);
        })
        .catch(() => {
          if (!cancelled) setMessage("Unable to load menu items.");
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [client, mode, restaurant, menuQuery]);
  function field(label: string, value: string, change: (value: string) => void) {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          style={styles.input}
          value={value}
          editable={!busy}
          onChangeText={change}
        />
      </View>
    );
  }
  function action(label: string, press: () => void, disabled = false) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || disabled }}
        disabled={busy || disabled}
        style={[styles.button, (busy || disabled) && { opacity: 0.48 }]}
        onPress={press}
      >
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    );
  }
  async function submit(confirmed: string) {
    if (!mode || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (mode === "new-restaurant")
        await client.submitRestaurant({
          restaurantName: name,
          firstLocation: {
            name,
            ...(confirmed ? { address: confirmed } : {}),
            kind,
            ...(website ? { websiteUrl: website } : {})
          }
        });
      else if (restaurant && mode === "add-location")
        await client.submitDirectoryProposal({
          kind: mode,
          restaurantId: restaurant.id,
          location: { name, address: confirmed, kind }
        });
      else if (restaurant && mode === "restaurant-correction" && locationId)
        await client.submitDirectoryProposal({
          kind: mode,
          restaurantId: restaurant.id,
          locationId,
          restaurantName: name,
          address: confirmed,
          note
        });
      else if (restaurant && mode === "menu-correction" && item)
        await client.submitDirectoryProposal({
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
      setMessage("Unable to submit. Check the details and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (
      mode === "menu-correction" ||
      (mode === "new-restaurant" && kind === "FOOD_TRUCK" && !address.trim())
    ) {
      await submit(address);
      return;
    }
    setBusy(true);
    try {
      setPreview(await client.previewAddress(address));
    } catch {
      setPreview({ status: "unavailable" });
    } finally {
      setBusy(false);
    }
  }
  function selectPlace(target: MenuItemTarget) {
    setRestaurant(target);
    setName(target.name);
    setLocationId("");
    setAddress("");
    setItem(null);
  }
  function selectLocation(id: string) {
    setLocationId(id);
    setAddress(restaurant?.locations.find((loc) => loc.id === id)?.address ?? "");
    const facts = item?.locations.find((loc) => loc.locationId === id);
    setPrice(facts?.priceMinMinor == null ? "" : (facts.priceMinMinor / 100).toFixed(2));
    setActive(facts?.active ?? true);
  }
  return (
    <View style={styles.panel}>
      {done ? (
        <>
          <Text style={styles.heading}>Suggestion received</Text>
          <Text>We’ll check your details before updating the directory.</Text>
          {action("Done", () => {
            setDone(false);
            setMode(null);
            setPreview(null);
          })}
        </>
      ) : preview ? (
        <>
          <Text style={styles.heading}>Confirm the address</Text>
          <Text>{preview.status === "matched" ? preview.address : address}</Text>
          <Text>
            {preview.status === "matched"
              ? "Suggested map address"
              : "Address lookup unavailable. You can submit the original."}
          </Text>
          {action("Change address", () => {
            setPreview(null);
          })}
          {action(
            "Confirm & submit",
            () => void submit(preview.status === "matched" ? preview.address : address)
          )}
        </>
      ) : !mode ? (
        <>
          <Text style={styles.heading}>Directory updates</Text>
          {(
            [
              ["new-restaurant", "Add a restaurant"],
              ["add-location", "Add a location"],
              ["restaurant-correction", "Correct restaurant details"],
              ["menu-correction", "Correct an existing menu item"]
            ] as const
          ).map(([value, label]) => (
            <View key={value}>
              {action(label, () => {
                setMode(value);
                setName("");
                setRestaurant(null);
              })}
            </View>
          ))}
        </>
      ) : (
        <>
          {action("‹ Directory updates", () => {
            setMode(null);
          })}
          {mode !== "new-restaurant" && (
            <>
              {field("Find a restaurant", query, setQuery)}
              {targets.map((target) => (
                <View key={target.id}>
                  {action(`${target.name}${restaurant?.id === target.id ? " ✓" : ""}`, () => {
                    selectPlace(target);
                  })}
                </View>
              ))}
            </>
          )}
          {(mode === "new-restaurant" || restaurant) && (
            <>
              {mode === "menu-correction" ? (
                <>
                  {field("Find menu item", menuQuery, setMenuQuery)}
                  {items.map((entry) => (
                    <View key={entry.id}>
                      {action(entry.name, () => {
                        setItem(entry);
                        setName(entry.name);
                      })}
                    </View>
                  ))}
                  {item && field("Menu name", name, setName)}
                </>
              ) : (
                field(mode === "add-location" ? "Location name" : "Restaurant name", name, setName)
              )}
              {restaurant &&
                (mode === "restaurant-correction" || mode === "menu-correction") &&
                restaurant.locations
                  .filter(
                    (loc) =>
                      mode !== "menu-correction" ||
                      item?.locations.some((entry) => entry.locationId === loc.id)
                  )
                  .map((loc) => (
                    <View key={loc.id}>
                      {action(`${loc.name}${locationId === loc.id ? " ✓" : ""}`, () => {
                        selectLocation(loc.id);
                      })}
                    </View>
                  ))}
              {mode === "menu-correction" ? (
                locationId ? (
                  <>
                    {field("Price (optional)", price, setPrice)}
                    {action(active ? "Currently served · Yes" : "Currently served · No", () => {
                      setActive(!active);
                    })}
                  </>
                ) : null
              ) : (
                field("Address", address, setAddress)
              )}
              {(mode === "new-restaurant" || mode === "add-location") && (
                <View style={styles.field}>
                  <Text style={styles.label}>Location type</Text>
                  {(["STANDALONE", "FOOD_TRUCK", "CANTEEN"] as const).map((value) => (
                    <View key={value}>
                      {action(`${value.replaceAll("_", " ")}${kind === value ? " ✓" : ""}`, () => {
                        setKind(value);
                      })}
                    </View>
                  ))}
                </View>
              )}
              {mode === "new-restaurant" && field("Website (optional)", website, setWebsite)}
              {mode.endsWith("correction") && field("Additional details (optional)", note, setNote)}
              {action(
                mode === "menu-correction" ? "Submit suggestion" : "Next",
                () => void confirm(),
                !name.trim() ||
                  (mode === "menu-correction"
                    ? !item
                    : !address.trim() && !(mode === "new-restaurant" && kind === "FOOD_TRUCK")) ||
                  (mode === "restaurant-correction" && !locationId)
              )}
            </>
          )}
        </>
      )}
      <Text accessibilityLiveRegion="polite">{busy ? "Working…" : message}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: { backgroundColor: "#fff", borderRadius: 14, padding: 16, gap: 12 },
  heading: { fontSize: 23, fontWeight: "700", color: "#211c18" },
  field: { gap: 5 },
  label: { fontSize: 14, fontWeight: "600", color: "#211c18" },
  input: { borderWidth: 1, borderColor: "#d9c9bc", padding: 11, minHeight: 48, borderRadius: 10 },
  button: {
    borderWidth: 1,
    borderColor: "#e9ded5",
    minHeight: 46,
    padding: 12,
    borderRadius: 10,
    justifyContent: "center"
  }
});
