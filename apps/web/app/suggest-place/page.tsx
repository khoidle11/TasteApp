import { notFound } from "next/navigation";
import { SuggestPlaceForm } from "./form";

export const dynamic = "force-dynamic";

export default function SuggestPlacePage() {
  if (process.env.TASTEAPP_MISSING_PLACE_ENABLED !== "true") notFound();
  return (
    <main>
      <h1>Missing a place?</h1>
      <p>Send it our way. We’ll review the suggestion before adding it to TasteApp.</p>
      <SuggestPlaceForm />
    </main>
  );
}
