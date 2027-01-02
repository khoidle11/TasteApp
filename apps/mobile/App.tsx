import type {
  CanonicalDish,
  RankingResponse,
  RankingInput,
  MenuItemTargetOptions
} from "@tasteapp/contracts";
import { ClerkProvider, useAuth, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";

import { getMobileAccountShellState } from "./src/account-shell";

import { DirectoryPanel } from "./src/directory-panel";
import { MenuItemPanel, type MobileReviewTarget } from "./src/menu-item-panel";
import { ReviewPanel } from "./src/review-panel";
import { loadRankings, rankingRows, searchDishes } from "./src/discovery";
import { getMobileHealthStatus } from "./src/health";

export default function App() {
  const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
    return <TasteAppMobileShell />;
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <TasteAppAuthenticatedShell />
    </ClerkProvider>
  );
}

function TasteAppAuthenticatedShell() {
  const { user } = useUser();
  const { getToken } = useAuth();

  return (
    <TasteAppMobileShell
      displayName={user ? getClerkDisplayName(user) : null}
      getAuthToken={getToken}
      isSignedIn={Boolean(user)}
    />
  );
}

type TasteAppMobileShellProps = {
  displayName?: string | null;
  getAuthToken?: () => Promise<string | null>;
  isSignedIn?: boolean;
};

function TasteAppMobileShell({
  displayName = null,
  getAuthToken,
  isSignedIn = false
}: TasteAppMobileShellProps) {
  const account = getMobileAccountShellState(
    isSignedIn
      ? {
          displayName
        }
      : null
  );
  const health = getMobileHealthStatus();
  const [origin, setOrigin] = useState<MenuItemTargetOptions["origin"]>();
  const [contribution, setContribution] = useState<"dish" | "directory" | "review" | null>(null);
  const [reviewTarget, setReviewTarget] = useState<MobileReviewTarget | null>(null);

  if (isSignedIn && contribution === "review" && reviewTarget) {
    return (
      <ScrollView key="review" contentContainerStyle={styles.screen}>
        <ReviewPanel
          target={reviewTarget}
          getAuthToken={getAuthToken}
          onClose={() => {
            setContribution(null);
            setReviewTarget(null);
          }}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <MobileDiscoverySurface />
      <View style={styles.accountPanel}>
        <Text style={styles.eyebrow}>TasteApp Mobile</Text>
        <Text style={styles.accountHeading}>{account.heading}</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Account</Text>
          <Text style={styles.value}>{account.statusLabel}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Service</Text>
          <Text style={styles.value}>{health.service}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Status</Text>
          <Text style={styles.value}>{health.status}</Text>
        </View>
        <Text style={styles.action}>{account.actionLabel}</Text>
      </View>
      {isSignedIn ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setContribution("dish");
            }}
          >
            <Text style={styles.action}>✦ Add a missing dish</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setContribution("directory");
            }}
          >
            <Text style={styles.action}>Directory updates</Text>
          </Pressable>
          {contribution === "directory" && (
            <DirectoryPanel getAuthToken={getAuthToken} origin={origin} />
          )}
          {contribution === "dish" && (
            <MenuItemPanel
              getAuthToken={getAuthToken}
              onReview={(target) => {
                setReviewTarget(target);
                setContribution("review");
              }}
              origin={origin}
              onOriginChange={setOrigin}
              onClose={() => {
                setContribution(null);
              }}
            />
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

function MobileDiscoverySurface() {
  const api = process.env.EXPO_PUBLIC_TASTEAPP_API_URL;
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [dishes, setDishes] = useState<CanonicalDish[]>([]);
  const [dish, setDish] = useState<CanonicalDish>();
  const [result, setResult] = useState<RankingResponse>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [convenience, setConvenience] = useState(false);
  const [page, setPage] = useState(0);

  async function search(boundary: RankingInput["area"]) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setPage(0);
    setResult(undefined);
    try {
      if (!dish) {
        setDishes([]);
        const matches = await searchDishes(api, query);
        setDishes(matches);
        if (!matches.length) setMessage("No matching dishes. Try another name.");
        return;
      }
      const response = await loadRankings(api, { canonicalDishId: dish.id, area: boundary });
      setResult(response);
      switch (response.status) {
        case "invalid":
          setMessage("Enter a ZIP code, city, county or state.");
          break;
        case "unsupported":
          setMessage("No boundary available. Try another area.");
          break;
        case "missingCenter":
          setMessage("No center found for " + response.label + ". Try another area.");
          break;
        case "unavailable":
          setMessage("Area search unavailable. Try again.");
          break;
      }
    } catch {
      setMessage("Search unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const rows = result?.status === "results" ? rankingRows(result, convenience) : [];
  const term = dish ? area : query;
  function button(label: string, action: () => void, key = label) {
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        disabled={busy}
        style={styles.submitButton}
        onPress={action}
      >
        <Text style={styles.submitButtonText}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.discoverySurface}>
      <Text style={styles.eyebrow}>Dish-first discovery</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {dish?.name ?? "Find food worth the trip."}
      </Text>
      {dish && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            setDish(undefined);
            setResult(undefined);
            setMessage("");
          }}
        >
          <Text style={styles.lede}>Change dish</Text>
        </Pressable>
      )}
      <TextInput
        accessibilityLabel={dish ? "Choose an area" : "Search for a dish"}
        placeholder={dish ? "ZIP, city, county or state" : "What are you craving?"}
        placeholderTextColor="#6d625a"
        style={styles.searchInput}
        value={term}
        maxLength={dish ? 100 : 120}
        editable={!busy}
        onChangeText={(value) => {
          if (dish) setArea(value);
          else {
            setQuery(value);
            setDishes([]);
          }
          setResult(undefined);
          setMessage("");
        }}
      />
      {term.trim().length > 0 &&
        button(dish ? "Find places" : "Search dishes", () => void search({ query: area }))}
      <Text accessibilityLiveRegion="polite" style={styles.dishMeta}>
        {busy ? "Searching…" : message}
      </Text>
      {!dish &&
        dishes.map((match) =>
          button(
            match.name,
            () => {
              setDish(match);
              setMessage("");
            },
            match.id
          )
        )}
      {result?.status === "ambiguous" && (
        <>
          <Text style={styles.sectionTitle}>Which area?</Text>
          {result.candidates.map((candidate) =>
            button(
              candidate.label,
              () => void search({ candidateId: candidate.id, providerId: result.providerId }),
              candidate.id
            )
          )}
        </>
      )}
      {result?.status === "results" && (
        <>
          <Text style={styles.sectionTitle}>{result.label}</Text>
          <Text style={styles.dishMeta}>
            Distances are approximate. Food Quality rankings account for review count.
          </Text>
          <View style={styles.segmentedControl}>
            {[5, 10, 25, 50].map((miles) => (
              <Pressable
                key={miles}
                accessibilityRole="button"
                accessibilityLabel={`Within ${String(miles)} miles`}
                style={styles.segmentedButton}
                onPress={() => void search({ point: result.origin, miles })}
              >
                <Text style={styles.segmentedButtonText}>{miles} mi</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Convenience</Text>
            <Switch
              accessibilityLabel="Convenience"
              value={convenience}
              onValueChange={(value) => {
                setConvenience(value);
                setPage(0);
              }}
            />
          </View>
          {result.incomplete && (
            <Text style={styles.dishMeta}>Places with unconfirmed locations are excluded.</Text>
          )}
          {!rows.length && <Text style={styles.dishMeta}>No places in this area.</Text>}
          {rows.slice(page * 10, page * 10 + 10).map(({ item, distance, quality, badge }) => (
            <View style={styles.dishCard} key={item.restaurantDishId + item.locationId}>
              <Text style={styles.dishName}>{item.name}</Text>
              <Text style={styles.dishMeta}>
                {item.restaurant} · {item.location}
                {item.chainCandidate && " · Multiple nearby locations"}
              </Text>
              <Text style={convenience && "rank" in item ? styles.rank : styles.dishMeta}>
                {distance}
              </Text>
              <Text style={styles.rank}>{quality}</Text>
              {badge && <Text style={styles.emerging}>{badge}</Text>}
            </View>
          ))}
          {page > 0 &&
            button("Previous page", () => {
              setPage(page - 1);
            })}
          {(page + 1) * 10 < rows.length &&
            button("Next page", () => {
              setPage(page + 1);
            })}
        </>
      )}
    </View>
  );
}

function getClerkDisplayName(user: {
  firstName?: string | null;
  fullName?: string | null;
  lastName?: string | null;
}): string | null {
  if (user.fullName) {
    return user.fullName;
  }

  const nameParts = [user.firstName, user.lastName].filter(Boolean);

  return nameParts.length > 0 ? nameParts.join(" ") : null;
}

const styles = StyleSheet.create({
  action: {
    color: "#b83d37",
    fontSize: 15,
    fontWeight: "700",
    marginTop: 20
  },
  error: {
    color: "#9f1d20",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 12
  },
  eyebrow: {
    color: "#b83d37",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 12,
    textTransform: "uppercase"
  },
  label: {
    color: "#59615e",
    fontSize: 15,
    fontWeight: "600"
  },
  panel: {
    backgroundColor: "#ffffff",
    borderColor: "#eadfd8",
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
    padding: 24,
    width: "100%"
  },
  input: {
    borderColor: "#b9c1bd",
    borderRadius: 6,
    borderWidth: 1,
    color: "#1f2523",
    fontSize: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  row: {
    alignItems: "center",
    borderColor: "#d6d0c6",
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 12
  },
  screen: {
    backgroundColor: "#fff9f4",
    flexGrow: 1,
    justifyContent: "flex-start",
    padding: 24
  },
  sectionTitle: {
    color: "#211c18",
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 26,
    marginBottom: 8
  },
  segmentedButton: {
    alignItems: "center",
    borderColor: "#b9c1bd",
    borderRadius: 6,
    borderWidth: 1,
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8
  },
  segmentedButtonSelected: {
    backgroundColor: "#1f2523",
    borderColor: "#1f2523"
  },
  segmentedButtonText: {
    color: "#1f2523",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center"
  },
  segmentedButtonTextSelected: {
    color: "#fffdfa"
  },
  segmentedControl: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12
  },
  submitButton: {
    alignItems: "center",
    backgroundColor: "#b83d37",
    borderRadius: 6,
    justifyContent: "center",
    marginTop: 16,
    minHeight: 48
  },
  submitButtonDisabled: {
    opacity: 0.6
  },
  submitButtonText: {
    color: "#fffdfa",
    fontSize: 16,
    fontWeight: "800"
  },
  success: {
    color: "#2f7a58",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 19,
    marginTop: 12
  },
  title: {
    color: "#211c18",
    fontSize: 34,
    fontWeight: "700",
    lineHeight: 36,
    marginBottom: 28
  },
  value: {
    color: "#211c18",
    fontFamily: "Courier",
    fontSize: 15
  },
  accountPanel: {
    backgroundColor: "#ffffff",
    borderColor: "#eadfd8",
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
    padding: 20,
    width: "100%"
  },
  accountHeading: {
    color: "#211c18",
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 29,
    marginBottom: 18
  },
  discoverySurface: {
    backgroundColor: "#ffffff",
    borderColor: "#eadfd8",
    borderRadius: 28,
    borderWidth: 1,
    marginBottom: 16,
    padding: 20,
    width: "100%"
  },
  lede: {
    color: "#6d625a",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16
  },
  searchInput: {
    backgroundColor: "#fff0e8",
    borderColor: "#eadfd8",
    borderRadius: 18,
    borderWidth: 1,
    color: "#211c18",
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 16
  },
  dishCard: {
    backgroundColor: "#fff9f4",
    borderRadius: 18,
    marginTop: 12,
    padding: 12
  },
  dishName: {
    color: "#211c18",
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 20
  },
  dishMeta: {
    color: "#6d625a",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4
  },
  rank: {
    color: "#b83d37",
    fontSize: 14,
    fontWeight: "800",
    marginTop: 8
  },
  emerging: {
    alignSelf: "flex-start",
    backgroundColor: "#e8f3ec",
    borderRadius: 999,
    color: "#2f7a58",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 6,
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 4
  }
});
