"use client";
import { useState, useRef, useEffect } from "react";
import { requestArea, resolveArea } from "./request-area";

export function DeviceSetup() {
  const [state, setState] = useState<"ready" | "pending" | "manual" | "failed" | number>("ready");
  const active = useRef<AbortController | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (state === "manual" || state === "failed") field.current?.focus();
    if (typeof state === "number") change.current?.focus();
  }, [state]);
  async function locate() {
    const controller = new AbortController();
    active.current = controller;
    setState("pending");
    const area = await requestArea(navigator.geolocation, resolveArea, controller.signal);
    if (!controller.signal.aborted) setState(area?.miles ?? "failed");
  }
  const manual = state === "manual" || state === "failed";
  return (
    <section aria-label="Search area preview" className="stack-list">
      <strong>Development preview · Sample rankings stay unchanged</strong>
      <p>
        Allow location to send your coordinates once to TasteApp for a 10-mile search area.
        Distances are approximate.
      </p>
      <p role="status">
        {state === "pending"
          ? "Waiting for location…"
          : state === "failed"
            ? "Location unavailable. Choose an area instead."
            : typeof state === "number"
              ? `Within ${String(state)} miles of your device.`
              : ""}
      </p>
      {manual && (
        <label className="stack-list">
          Choose an area
          <input ref={field} aria-describedby="area-note" autoComplete="off" />
          <span id="area-note">Area lookup isn’t connected yet. This text stays on this page.</span>
        </label>
      )}
      <div className="filter-row">
        {typeof state !== "number" && (
          <button
            type="button"
            className="button button-primary"
            disabled={state === "pending"}
            onClick={() => void locate()}
          >
            Use device location
          </button>
        )}
        {!manual && (
          <button
            type="button"
            className="button button-secondary"
            ref={change}
            onClick={() => {
              active.current?.abort();
              setState("manual");
            }}
          >
            Change area
          </button>
        )}
      </div>
    </section>
  );
}
