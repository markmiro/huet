import { Config } from 'tailwind-merge';
/**
 * Adds Huet's conflict groups to a tailwind-merge config. Use it when you
 * already extend tailwind-merge: `extendTailwindMerge(yourExtension, withHuet)`.
 */
export declare function withHuet(config: Config<string, string>): Config<string, string>;
/** tailwind-merge's twMerge with Huet's conflict groups. Use it in cn(): `twMerge(clsx(inputs))`. */
export declare const twMerge: (...classLists: import('tailwind-merge').ClassNameValue[]) => string;
