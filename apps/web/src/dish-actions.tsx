"use client";

import { useId, useRef } from "react";

type Action = "Save" | "Review";

export function DishActions({
  restaurant,
  onAction,
  onReport
}: {
  restaurant: string;
  onAction: (action: Action) => void;
  onReport: (reason: string) => void;
}) {
  return (
    <div
      className="action-bar"
      style={{
        position: "sticky",
        bottom: 8,
        background: "var(--ta-surface)",
        padding: 10,
        borderRadius: 20,
        boxShadow: "0 6px 24px #48261322"
      }}
    >
      <strong>{restaurant}</strong>
      {(["Save", "Review"] as const).map((action) => (
        <button
          key={action}
          type="button"
          className="button button-secondary"
          aria-label={action + " at " + restaurant}
          onClick={() => {
            onAction(action);
          }}
        >
          {action}
        </button>
      ))}
      <ReportSheet restaurant={restaurant} onReport={onReport} />
    </div>
  );
}

export function SignInGate({ onSignIn, action }: { onSignIn: () => void; action: string }) {
  return (
    <div className="state-note state-note-info">
      <p>Sign in to continue · {action}</p>
      <button type="button" className="button button-primary" onClick={onSignIn}>
        Sign in
      </button>
    </div>
  );
}

export function ReviewSignals() {
  return (
    <div className="stack-list">
      {["Taste", "Value", "Portion", "Temperature", "Ingredient quality"].map((label) => (
        <label key={label}>
          {label}{" "}
          <select name={label} required defaultValue="">
            <option value="" disabled>
              Rate
            </option>
            {[1, 2, 3, 4, 5].map((score) => (
              <option key={score}>{score}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

export function ReportSheet({
  restaurant,
  onReport
}: {
  restaurant: string;
  onReport: (reason: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  return (
    <>
      <button
        type="button"
        className="button button-secondary"
        onClick={() => dialog.current?.showModal()}
      >
        Report<span className="sr-only"> {restaurant}</span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        style={{ border: 0, borderRadius: 20, width: "min(90%,26rem)" }}
      >
        <form
          className="stack-list"
          method="dialog"
          onSubmit={(event) => {
            const reason = new FormData(event.currentTarget).get("reason");
            if (typeof reason === "string") onReport(reason);
          }}
        >
          <h2 id={title}>Report {restaurant}</h2>
          <label>
            Reason{" "}
            <select name="reason">
              <option>Incorrect information</option>
              <option>Spam</option>
            </select>
          </label>
          <button className="button button-primary">Preview report</button>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
        </form>
      </dialog>
    </>
  );
}
