"use server";

export async function suggestPlace(_previous: string, form: FormData): Promise<string> {
  if (process.env.TASTEAPP_MISSING_PLACE_ENABLED !== "true") return "Suggestions are unavailable.";
  const website = formText(form, "website").trim();
  try {
    const response = await fetch(
      `${process.env.TASTEAPP_API_URL ?? "http://127.0.0.1:4000"}/v1/missing-place-suggestions`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: formText(form, "name"),
          googleMapsUrl: formText(form, "maps"),
          ...(website ? { websiteUrl: website } : {})
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
      }
    );
    if (response.status === 201) return "Thanks. Your suggestion is waiting for review.";
    if (response.status === 429) return "Too many suggestions. Please try again later.";
    if (response.status === 400) return "Enter a place name and valid Google Maps link.";
    return "Suggestions are unavailable. Please try again later.";
  } catch {
    return "Suggestions are unavailable. Please try again later.";
  }
}

function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
