"use client";
import type { MenuItemTargetOptions } from "@tasteapp/contracts";

// Keep device coordinates in the active browser session's memory only.
let origin: MenuItemTargetOptions["origin"];
export function getSearchOrigin() {
  return origin;
}
export function setSearchOrigin(value: NonNullable<MenuItemTargetOptions["origin"]>) {
  origin = value;
}
