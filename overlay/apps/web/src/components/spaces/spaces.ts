import { createContext } from "react";
import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { ModelSelection, ScopedThreadRef } from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import { create } from "zustand";
import {
  getLocalStorageItem,
  readLocalStorageValue,
  removeLocalStorageItem,
  useLocalStorage,
  writeLocalStorageValue,
} from "../../hooks/useLocalStorage";
import { randomUUID } from "../../lib/utils";

const Settings = Schema.Struct({
  groupId: Schema.String,
  name: Schema.String,
  goal: Schema.String,
  instructions: Schema.String,
  model: ModelSelection,
  worker: Schema.NullOr(ModelSelection),
});
const encodeSettings = Schema.encodeSync(Schema.fromJsonString(Settings));
const decodeSettings = Schema.decodeOption(Schema.fromJsonString(Settings));
const decodeWorker = Schema.decodeOption(Schema.fromJsonString(ModelSelection));
const Space = Schema.Struct({
  ...Settings.fields,
  coordinator: ScopedThreadRef,
  briefId: Schema.optionalKey(Schema.String),
  pending: Schema.optionalKey(Schema.Struct({ id: Schema.String, ending: Schema.Boolean })),
});
export type Space = typeof Space.Type;
const Spaces = Schema.Array(Space);
const key = "n3:spaces:v1";
const empty: readonly Space[] = [];
export function useSpaces() {
  return useSpaceCache().filter((s) => !s.pending?.ending);
}
export function useSpaceCache() {
  return useLocalStorage(key, empty, Spaces)[0];
}
export function isCoordinator(space: Space, thread: EnvironmentThreadShell) {
  return (
    space.coordinator.environmentId === thread.environmentId &&
    space.coordinator.threadId === thread.id &&
    thread.group?.id === space.groupId
  );
}
type SpaceIdentity = Pick<Space, "groupId" | "coordinator">;
export const spaceScope = (space: SpaceIdentity) =>
  scopedThreadKey(space.coordinator) + ":" + space.groupId;
const lastTabKey = (space: SpaceIdentity) =>
  "n3:last-tab:v1:" + scopedThreadKey(space.coordinator) + ":" + space.groupId;
export function rememberSpaceTab(space: SpaceIdentity, current: ScopedThreadRef) {
  writeLocalStorageValue(lastTabKey(space), current, space.coordinator, ScopedThreadRef);
}
export function lastSpaceTab(space: Space) {
  return readLocalStorageValue(lastTabKey(space), space.coordinator, ScopedThreadRef);
}
export function saveSpace(space: Space, remove = false) {
  const kept = (getLocalStorageItem(key, Spaces) ?? []).filter(
    (s) =>
      s.groupId !== space.groupId &&
      scopedThreadKey(s.coordinator) !== scopedThreadKey(space.coordinator),
  );
  writeLocalStorageValue(key, remove ? kept : [...kept, space], empty, Spaces);
  const saved = getLocalStorageItem(key, Spaces)?.find((s) => s.groupId === space.groupId);
  if (remove ? saved !== undefined : !saved || !Schema.toEquivalence(Space)(saved, space))
    throw new Error("Could not save channel settings on this device.");
  if (remove) {
    removeLocalStorageItem(lastTabKey(space));
    useSpaceUI.setState(({ tabs, focus, splits, splitFocus }) => {
      const { [spaceScope(space)]: _closed, ...remaining } = tabs;
      return {
        tabs: remaining,
        splitFocus: { ...splitFocus, [spaceScope(space)]: null },
        splits: { ...splits, [spaceScope(space)]: [] },
        focus: { ...focus, [spaceScope(space)]: null },
      };
    });
  }
}

export const SpaceTabCloseContext = createContext<(() => void) | null>(null);

type SpaceUI = {
  splits: Record<string, readonly string[]>;
  splitFocus: Record<string, string | null>;
  dialog: { id: string; thread: EnvironmentThreadShell | null } | null;
  tabs: Record<string, readonly string[]>;
  focus: Record<string, { key: string; anchor: string } | null>;
};
export const useSpaceUI = create<SpaceUI>(() => ({
  dialog: null,
  tabs: {},
  focus: {},
  splits: {},
  splitFocus: {},
}));
// T3 removes archived workers from the route list. Keep the preview on the coordinator route.
export function focusArchivedWorker(thread: EnvironmentThreadShell) {
  if (!thread.group) return null;
  const space = readLocalStorageValue(key, empty, Spaces).find(
    (s) => !s.pending?.ending && s.groupId === thread.group?.id && !isCoordinator(s, thread),
  );
  if (!space) return null;
  const worker = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
  useSpaceUI.setState(({ focus }) => ({
    focus: {
      ...focus,
      [spaceScope(space)]: {
        key: focus[spaceScope(space)]?.anchor === worker ? focus[spaceScope(space)]!.key : worker,
        anchor: scopedThreadKey(space.coordinator),
      },
    },
  }));
  return space.coordinator;
}
export function openSpaceDialog(thread: EnvironmentThreadShell | null = null) {
  useSpaceUI.setState({ dialog: { id: randomUUID(), thread } });
}
export type BriefKind = "created" | "promoted" | "updated" | "restored" | "ended";
export function spaceBrief(space: Space, kind: BriefKind) {
  const heading = "[N3 Space " + kind + "] " + space.name;
  if (kind === "ended")
    return (
      heading +
      "\nStop coordinating this Space. Return to normal conversation. Leave existing threads and their work untouched. Acknowledge briefly."
    );
  const worker = space.worker ?? space.model;
  return [
    heading,
    "You coordinate this Space. The interface calls it a channel. Refer to it as #" +
      space.name.replace(/^#+/, "") +
      ". Answer questions about progress yourself. Delegate substantive work to workers. Keep the goal, decisions and dependencies current.",
    "Goal: " + space.goal,
    "Group ID: " +
      space.groupId +
      ". Check existing group members before starting new work. Preserve decisions already made here.",
    "When asked to start work, use t3_thread_list with allProjects to find this group and t3_thread_read to check the relevant workers. Route decisions and follow-ups to their existing owners with t3_thread_send. Start one separate top-level T3 thread per new independent task with t3_thread_launch, notifyOnCompletion: true, a short title, the goal, assigned scope and constraints. Use independent worktrees for concurrent edits. Include each returned link verbatim so its live card appears here.",
    "Default worker model: " +
      JSON.stringify(worker) +
      ". Use this modelSelection unless I request another. If unavailable, ask before switching.",
    "A launch notification covers the first run only. Read the worker on notification and before reporting later progress. Look for unanswered questions even in idle workers. Surface decisions, blockers and meaningful results with links to the worker and its output. Keep routine updates brief. When a worker needs the user, state the exact decision and link the worker. Do not approve on the user’s behalf. A completed turn does not mean shipped or archived. Say when an action failed and what remains.",
    space.instructions ? "Additional Space instructions: " + space.instructions : "",
    kind === "restored"
      ? "Resume coordination with the request below."
      : kind === "updated"
        ? "Apply these settings going forward. Acknowledge the change briefly. Do not start work in this turn."
        : "For this first reply only, do not use tools, do work or start threads. " +
          (kind === "promoted"
            ? "Use our conversation so far and acknowledge relevant progress. "
            : "") +
          "Describe our goal in one sentence. Ask one concrete opening question grounded in the goal, offering one or two useful starting points. If they are independent, offer to start both in parallel. Avoid setup instructions and boilerplate.",
    kind === "restored" ? "" : settingsMarker + encodeSettings(space),
  ]
    .filter(Boolean)
    .join("\n\n");
}
const settingsMarker = "N3 settings v1: ";
export function readSpaceBrief(thread: EnvironmentThreadShell, text: string): Space | null {
  const groupId = thread.group?.id;
  if (!groupId) return null;
  const header =
    /^\[N3 Space (created|promoted|updated|restored)\] ([^\n]+)\n\nYou coordinate this Space\./.exec(
      text,
    );
  if (!header) return null;
  const coordinator = scopeThreadRef(thread.environmentId, thread.id);
  const line = text.split("\n").at(-1) ?? "";
  if (line.startsWith(settingsMarker)) {
    const settings = decodeSettings(line.slice(settingsMarker.length));
    if (
      settings._tag === "None" ||
      settings.value.groupId !== groupId ||
      settings.value.name !== header[2]
    )
      return null;
    return { ...settings.value, coordinator };
  }
  // Older briefs carry the worker selection but omit the coordinator model.
  const goal = text.match(
    /\n\nGoal: ([\s\S]+?)\n\nGroup ID: ([^\n]+?)\. Check existing group members/,
  );
  const worker = text.match(
    /\n\nDefault worker model: (.+)\. Use this modelSelection unless I request another\./,
  );
  if (!goal?.[1] || goal[2] !== groupId || !worker?.[1] || !header[2]) return null;
  const model = decodeWorker(worker[1]);
  if (model._tag === "None") return null;
  const instructions =
    text.match(
      /\n\nAdditional Space instructions: ([\s\S]*?)\n\n(?:For this first reply only,|Apply these settings going forward\.|Resume coordination with the request below\.)/,
    )?.[1] ?? "";
  return {
    coordinator,
    groupId,
    name: header[2],
    goal: goal[1],
    instructions,
    model: thread.modelSelection,
    worker: Schema.toEquivalence(ModelSelection)(thread.modelSelection, model.value)
      ? null
      : model.value,
  };
}
export function restoreSpaceBrief(thread: EnvironmentThreadShell, text: string) {
  const space = readLocalStorageValue(key, empty, Spaces).find(
    (s) => !s.pending?.ending && isCoordinator(s, thread),
  );
  return space ? spaceBrief(space, "restored") + "\n\n" + text : text;
}
