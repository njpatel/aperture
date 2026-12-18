import * as Schema from "effect/Schema";
import { createContext, useContext } from "react";
import { useLocalStorage } from "~/hooks/useLocalStorage";

export function usePanePreference() {
  return useLocalStorage("t3-inset:workspace-panes", true, Schema.Boolean);
}

export const InsetPanes = createContext(false);

export function useInsetPanes() {
  return useContext(InsetPanes);
}

export const paneFrame =
  "rounded-[12px] bg-background shadow-[0_1px_3px_rgb(0_0_0/0.06),0_3px_8px_rgb(0_0_0/0.05)] after:pointer-events-none after:absolute after:inset-0 after:z-40 after:rounded-[inherit] after:border after:border-foreground/12 focus-within:after:border-foreground/25 dark:shadow-[0_2px_6px_rgb(0_0_0/0.22)]";
