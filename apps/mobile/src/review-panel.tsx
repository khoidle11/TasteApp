import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  CreateDishReviewInputSchema,
  dishReviewClient,
  reviewSignals,
  type DishReviewTarget,
  type DishReviewTargetDetails,
  type ReviewRatings
} from "@tasteapp/contracts";

class SubmissionConflict extends Error {}

function submissionKey() {
  // An idempotency identifier, independent of authentication or authorization.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === "x" ? random : (random & 3) | 8).toString(16);
  });
}
export function ReviewPanel({
  target,
  getAuthToken,
  onClose
}: {
  target: DishReviewTarget;
  getAuthToken?: () => Promise<string | null>;
  onClose: () => void;
}) {
  const [details, setDetails] = useState<DishReviewTargetDetails | null>(null);
  const [step, setStep] = useState(0);
  const [ratings, setRatings] = useState<Partial<ReviewRatings>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const key = useRef(submissionKey());
  const client = useMemo(
    () =>
      dishReviewClient(async (path, method, body) => {
        const url = process.env.EXPO_PUBLIC_TASTEAPP_API_URL;
        const token = await getAuthToken?.();
        if (!url || !token) throw new Error("Sign in before reviewing.");
        const response = await fetch(`${url.replace(/\/$/, "")}${path}`, {
          method,
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          ...(body === undefined ? {} : { body: JSON.stringify(body) })
        });
        if (response.status === 409) throw new SubmissionConflict();
        if (!response.ok) throw new Error("Review unavailable.");
        return response.json() as Promise<unknown>;
      }),
    [getAuthToken]
  );
  useEffect(() => {
    let cancelled = false;
    void client
      .target({ restaurantDishId: target.restaurantDishId, locationId: target.locationId })
      .then((result) => {
        if (!cancelled) setDetails(result);
      })
      .catch(() => {
        if (!cancelled) setMessage("This review target is unavailable.");
      });
    return () => {
      cancelled = true;
    };
  }, [client, target]);
  async function submit() {
    if (busy || !details) return;
    const input = CreateDishReviewInputSchema.safeParse({
      restaurantDishId: details.restaurantDishId,
      locationId: details.locationId,
      ...ratings,
      note: note.trim() || undefined,
      submissionId: key.current
    });
    if (!input.success) {
      setMessage("Complete all five ratings.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await client.create(input.data);
      setDone(true);
    } catch (error) {
      setMessage(
        error instanceof SubmissionConflict
          ? "This visit already has a review with different details. Check My reviews on the web to edit it."
          : "Couldn’t save your review. Try again."
      );
    } finally {
      setBusy(false);
    }
  }
  const signal = reviewSignals[step];
  return (
    <View style={styles.panel}>
      {done ? (
        <>
          <Text style={styles.heading}>Review saved!</Text>
          <Text>Thanks for sharing your bite with the next diner.</Text>
          <Pressable accessibilityRole="button" style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>Done</Text>
          </Pressable>
        </>
      ) : details ? (
        <>
          <Text style={styles.progress}>REVIEW · {step + 1} of 6</Text>
          <Text style={styles.label}>
            {details.name} · {details.restaurant} · {details.location}
          </Text>
          {signal ? (
            <>
              <Text style={styles.heading}>{signal.title}</Text>
              <View style={styles.row}>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Pressable
                    key={rating}
                    accessibilityRole="button"
                    accessibilityLabel={`${String(rating)} of 5`}
                    accessibilityState={{ selected: ratings[signal.key] === rating }}
                    style={[styles.score, ratings[signal.key] === rating && styles.selected]}
                    onPress={() => {
                      setRatings((previous) => ({ ...previous, [signal.key]: rating }));
                    }}
                  >
                    <Text
                      style={[styles.label, ratings[signal.key] === rating && styles.buttonText]}
                    >
                      {rating}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.row}>
                <Text>{signal.low}</Text>
                <Text>{signal.high}</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.heading}>Anything else about the food?</Text>
              <TextInput
                accessibilityLabel="Optional note"
                style={styles.input}
                multiline
                maxLength={2000}
                value={note}
                onChangeText={setNote}
                placeholder="Optional note"
              />
            </>
          )}
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                if (step === 0) onClose();
                else setStep(step - 1);
              }}
              style={styles.score}
            >
              <Text style={styles.label}>Back</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy || (signal !== undefined && ratings[signal.key] === undefined)}
              onPress={() => {
                if (signal) setStep(step + 1);
                else void submit();
              }}
              style={[
                styles.button,
                (busy || (signal !== undefined && ratings[signal.key] === undefined)) &&
                  styles.disabled
              ]}
            >
              <Text style={styles.buttonText}>{signal ? "Next" : "Post review"}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <Text>{message || "Finding your dish…"}</Text>
          <Pressable accessibilityRole="button" onPress={onClose}>
            <Text style={styles.label}>Back</Text>
          </Pressable>
        </>
      )}
      <Text accessibilityLiveRegion="polite">{busy ? "Saving…" : message}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: { backgroundColor: "#fffaf5", borderRadius: 20, padding: 18, gap: 16 },
  heading: { color: "#2a201d", fontSize: 26, fontWeight: "700" },
  label: { color: "#3d2e28", fontWeight: "600" },
  progress: { color: "#a5342d", fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  score: {
    borderWidth: 1,
    borderColor: "#dfcfc3",
    borderRadius: 12,
    minHeight: 48,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 12
  },
  selected: { backgroundColor: "#a5342d" },
  button: {
    backgroundColor: "#a5342d",
    borderRadius: 14,
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    padding: 12
  },
  buttonText: { color: "#fff", fontWeight: "700" },
  disabled: { opacity: 0.45 },
  input: {
    borderWidth: 1,
    borderColor: "#dfcfc3",
    borderRadius: 12,
    padding: 14,
    minHeight: 100,
    textAlignVertical: "top"
  }
});
