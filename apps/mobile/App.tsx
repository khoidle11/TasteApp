import type { MenuItemTargetOptions } from "@tasteapp/contracts";
import { ClerkProvider, useAuth, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { getMobileAccountShellState } from "./src/account-shell";

import { DirectoryPanel } from "./src/directory-panel";
import { MenuItemPanel, type MobileReviewTarget } from "./src/menu-item-panel";
import { ReviewPanel } from "./src/review-panel";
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
  return (
    <View style={styles.discoverySurface}>
      <Text style={styles.eyebrow}>Dish-first discovery</Text>
      <Text style={styles.title}>Find food worth the trip.</Text>
      <Text style={styles.lede}>
        Food-quality rank stays visible while distance and trust evidence stay close by.
      </Text>
      <TextInput
        accessibilityLabel="Search for a dish"
        placeholder="What are you craving?"
        placeholderTextColor="#6d625a"
        style={styles.searchInput}
      />
      <Text style={styles.sectionTitle}>Top near you</Text>
      <View style={styles.dishCard}>
        <View style={styles.dishFallback}>
          <View style={styles.fallbackPlate} />
          <View style={styles.fallbackDish} />
        </View>
        <View style={styles.dishCopy}>
          <Text style={styles.dishName}>Spicy tonkotsu ramen</Text>
          <Text style={styles.dishMeta}>Kizuki Ramen · Fremont</Text>
          <Text style={styles.rank}>#1 · 4.8 food quality</Text>
          <Text style={styles.dishMeta}>0.8 mi · $$</Text>
          <Text style={styles.emerging}>Emerging</Text>
        </View>
      </View>
      <Text style={styles.discoveryNote}>
        Signed-out browsing stays open; save and review are explicit sign-in gates.
      </Text>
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
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
    padding: 12
  },
  dishFallback: {
    alignItems: "center",
    backgroundColor: "#fff0e8",
    borderRadius: 16,
    height: 112,
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
    width: 112
  },
  fallbackPlate: {
    backgroundColor: "#ffffff",
    borderRadius: 40,
    height: 66,
    position: "absolute",
    width: 78
  },
  fallbackDish: {
    backgroundColor: "#e65c52",
    borderRadius: 28,
    height: 34,
    position: "absolute",
    transform: [{ rotate: "-8deg" }],
    width: 52
  },
  dishCopy: {
    flex: 1,
    justifyContent: "center"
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
  },
  discoveryNote: {
    color: "#325d8c",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 16
  }
});
