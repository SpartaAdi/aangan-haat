import { clsx, type ClassValue } from "clsx";

/**
 * Joins class names. Deliberately clsx-only (no tailwind-merge, ~7 KB) to stay inside the
 * 170 KB-per-route budget: a className passed to a component ADDS classes, it does not
 * override ones the component already sets. Use a variant prop to change a built-in style.
 */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
