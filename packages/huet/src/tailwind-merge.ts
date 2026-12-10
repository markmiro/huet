/*
  tailwind-merge support, for cn() helpers like shadcn's. tailwind-merge drops
  classes that a later class overrides, but it doesn't know Huet classes, so
  cn("huet-bg-20", "huet-bg-blue-20") would keep both and mountTheme would throw.
  Here each property's Huet classes, variants included, share one conflict group,
  matching validateClasses: huet-text-60, huet-bg/text-80 and huet-muted all
  color text. They also conflict with Tailwind's own utility for that color, so
  the last class wins whichever kind it is. huet-border-30 replaces border-huet-border
  but never border-2.

  tailwind-merge is an optional peer dependency: install it to use this entry.
*/
import { extendTailwindMerge, mergeConfigs, type Config } from "tailwind-merge";
import { colorProperties, propertyOf, type ColorProperty } from "./core/classes";

type HuetGroup = `huet-${ColorProperty}`;

/** Tailwind's class groups for each property. The first is the one that sets every side. */
const tailwindGroups: Record<ColorProperty, readonly string[]> = {
  bg: ["bg-color"],
  text: ["text-color"],
  border: ["border-color", ...["x", "y", "s", "e", "bs", "be", "t", "r", "b", "l"].map((side) => `border-color-${side}`)],
  outline: ["outline-color"],
  ring: ["ring-color"],
  fill: ["fill"],
  stroke: ["stroke"],
};

/**
 * Adds Huet's conflict groups to a tailwind-merge config. Use it when you
 * already extend tailwind-merge: `extendTailwindMerge(yourExtension, withHuet)`.
 */
export function withHuet(config: Config<string, string>): Config<string, string> {
  const classGroups: Record<string, Config<string, string>["classGroups"][string]> = {};
  const conflictingClassGroups: Record<string, string[]> = {};
  for (const property of colorProperties) {
    const group: HuetGroup = `huet-${property}`;
    classGroups[group] = [(name: string) => propertyOf(name) === property];
    conflictingClassGroups[group] = [...tailwindGroups[property]];
    // A side's color, such as border-t-*, refines huet-border-* instead of replacing it.
    conflictingClassGroups[tailwindGroups[property][0]] = [group];
  }
  return mergeConfigs(config, { extend: { classGroups, conflictingClassGroups } });
}

/** tailwind-merge's twMerge with Huet's conflict groups. Use it in cn(): `twMerge(clsx(inputs))`. */
export const twMerge = extendTailwindMerge(withHuet);
