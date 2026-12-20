import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Discovery } from "./discovery";

function checkReturn(container: HTMLElement, label: "Save" | "Review") {
  const root = createRoot(container);
  try {
    flushSync(() => {
      root.render(createElement(Discovery, { scene: "quality" }));
    });
    const second = container.querySelectorAll("article")[1];
    const button = second?.querySelector<HTMLButtonElement>(
      `button[aria-label="${label} at Menya Musashi"]`
    );
    if (!button || !second) throw Error("Second result missing");
    const press = (control: HTMLButtonElement) => {
      control.focus();
      flushSync(() => {
        control.click();
      });
    };
    press(button);
    const signIn = Array.from(second.querySelectorAll("button")).find(
      (item) => item.textContent === "Sign in"
    );
    if (!signIn) throw Error("No sign-in gate on second result");
    press(signIn);
    if (document.activeElement !== button) throw Error("Focus did not return to " + label);
    const message = second.querySelector('[role="status"]')?.textContent;
    if (
      !message?.includes("Signed in") ||
      !message.includes(label) ||
      !message.includes("Menya Musashi") ||
      !message.includes("confirm")
    )
      throw Error("Missing continuation announcement");
    if (second.textContent.includes("Preview ·")) throw Error("Automatic action");
    press(button);
    if (!second.textContent.includes("Preview · " + label + " · Menya Musashi"))
      throw Error("Explicit confirmation failed");
  } finally {
    root.unmount();
  }
}
const container = document.getElementById("root");
const result = document.getElementById("result");
if (import.meta.env.DEV && container && result) {
  try {
    checkReturn(container, "Review");
    checkReturn(container, "Save");
    result.textContent = "Pass";
  } catch (error) {
    result.textContent = String(error);
    throw error;
  }
}
