"use client";

import { useActionState } from "react";
import { suggestPlace } from "./actions";

export function SuggestPlaceForm() {
  const [message, action, pending] = useActionState(suggestPlace, "");
  return (
    <form action={action}>
      <p>
        <label>
          Place name <input name="name" required maxLength={120} />
        </label>
      </p>
      <p>
        <label>
          Google Maps link <input name="maps" type="url" required maxLength={2048} />
        </label>
      </p>
      <p>
        <label>
          Website (optional) <input name="website" type="url" maxLength={2048} />
        </label>
      </p>
      <button disabled={pending} type="submit">
        Send suggestion
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
