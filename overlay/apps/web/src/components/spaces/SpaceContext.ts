import { createContext } from "react";
import { ScopedThreadRef, TurnItemId } from "@t3tools/contracts";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import * as Schema from "effect/Schema";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import type { Space } from "./spaces";
import type { SpaceStatus } from "./spaceStatus";

const Artifact = Schema.Struct({
  source: ScopedThreadRef,
  itemId: TurnItemId,
  title: Schema.String,
  savedAt: Schema.String,
});
export type Artifact = typeof Artifact.Type;
const Artifacts = Schema.Array(Artifact);
export const artifactKey = (a: Pick<Artifact, "source" | "itemId">) =>
  JSON.stringify(["artifact", scopedThreadKey(a.source), a.itemId]);

// Store pointers only. Opening an artifact checks access to the source on its own server.
export function useSpaceArtifacts(space: Space) {
  return useLocalStorage(
    "n3:artifacts:v1:" + scopedThreadKey(space.coordinator) + ":" + space.groupId,
    [],
    Artifacts,
  );
}

export type WorkerState = {
  thread: EnvironmentThreadShell;
  status: SpaceStatus;
  label: string;
  detail: string;
};

export const SpaceContext = createContext<{
  coordinatorKey: string;
  currentKey: string;
  workers: ReadonlyMap<string, WorkerState>;
  artifacts: readonly Artifact[];
  save: (artifact: Artifact) => void;
  open: (key: string) => void;
  menu: (key: string, event: React.MouseEvent) => void;
} | null>(null);
