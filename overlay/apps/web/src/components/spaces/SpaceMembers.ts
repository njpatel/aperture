import { useAtomValue } from "@effect/atom-react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { presentThreadShell } from "@t3tools/client-runtime/state/shell";
import { AsyncResult } from "effect/reactivity";
import { useArchivedThreadSnapshots } from "../../lib/archivedThreadsState";
import { useQuietThreadShells } from "../../state/entities";
import { useConnectedEnvironmentIds } from "../../state/environments";
import { environmentAtomList, environmentIdsKey } from "../../state/environmentAtomList";
import { serverEnvironment } from "../../state/server";
import { isCoordinator, type Space } from "./spaces";
import { threadKey } from "./spaceStatus";

const schedules = environmentAtomList("n3:space-schedules", (environmentId) =>
  serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
);

export function useSpaceMembers(space: Space) {
  const connected = useConnectedEnvironmentIds();
  const active = useQuietThreadShells().filter(
    (t) => !t.deletedAt && t.group?.id === space.groupId && !isCoordinator(space, t),
  );
  const { snapshots } = useArchivedThreadSnapshots(connected);
  const all = new Map(active.map((t) => [threadKey(t), t]));
  for (const { environmentId, snapshot } of snapshots) {
    for (const t of snapshot.threads) {
      if (t.group?.id !== space.groupId || !t.archivedAt || t.deletedAt) continue;
      const thread = presentThreadShell(environmentId, t);
      if (!isCoordinator(space, thread) && !all.has(threadKey(thread)))
        all.set(threadKey(thread), thread);
    }
  }
  const ids = connected.filter((id) => active.some((t) => t.environmentId === id));
  const results = useAtomValue(schedules(environmentIdsKey(ids)));
  const scheduled = new Map<string, string>();
  results.forEach((result, i) => {
    const environmentId = ids[i];
    if (!environmentId) return;
    for (const task of AsyncResult.getOrElse(result, () => null)?.tasks ?? []) {
      if (task.enabled && task.threadId)
        scheduled.set(scopedThreadKey(scopeThreadRef(environmentId, task.threadId)), task.title);
    }
  });
  return { members: Array.from(all.values()), scheduled };
}
