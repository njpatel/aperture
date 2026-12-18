import { useAtomValue } from "@effect/atom-react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  createEnvironmentRpcCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  AuthOrchestrationOperateScope,
  CommandId,
  ORCHESTRATION_V2_WS_METHODS as rpc,
  TurnItemId,
} from "@t3tools/contracts";
import { useGT } from "gt-react";
import { useEffect, useEffectEvent } from "react";
import { connectionAtomRuntime } from "../../connection/runtime";
import { randomUUID } from "../../lib/utils";
import { useQuietThreadShells } from "../../state/entities";
import { useEnvironmentScope } from "../../state/session";
import { liveShellEnvironmentIdsAtom } from "../../state/shell";
import { threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { toastManager } from "../ui/toast";
import { isCoordinator, readSpaceBrief, saveSpace, useSpaceCache, type Space } from "./spaces";

// A single tag points at the user message. Settings stay in the conversation,
// and a new device can read one item even after it leaves the snapshot window.
const prefix = "n3:space:";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const tagCommand = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "n3:space:tag",
  tag: rpc.dispatchCommand,
});
const readCommand = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "n3:space:brief",
  tag: rpc.getTurnItem,
});
const findCommand = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "n3:space:find",
  tag: rpc.searchThread,
});

export function SpaceSyncHost() {
  const live = useAtomValue(liveShellEnvironmentIdsAtom);
  const threads = useQuietThreadShells();
  const cache = useSpaceCache();
  const byGroup = new Map(cache.map((s) => [s.groupId, s]));
  return (
    <>
      {threads.map((t) => {
        if (!t.group || t.deletedAt || t.archivedAt || !live.has(t.environmentId)) return null;
        const local = byGroup.get(t.group.id);
        const cached = local && isCoordinator(local, t) ? local : undefined;
        const ids = (t.source.tags ?? [])
          .filter((tag) => tag.startsWith(prefix) && uuid.test(tag.slice(prefix.length)))
          .map((tag) => tag.slice(prefix.length));
        if (!cached && !ids.length) return null;
        if (local && !cached) return null;
        if (
          cached &&
          !cached.pending &&
          ids.length === 1 &&
          cached.briefId === ids[0] &&
          cached.name === t.title
        )
          return null;
        const key = JSON.stringify([
          scopedThreadKey(scopeThreadRef(t.environmentId, t.id)),
          t.group.id,
          ids,
          cached?.briefId,
          cached?.pending?.id,
        ]);
        return <SyncCoordinator key={key} thread={t} ids={ids} cached={cached} />;
      })}
    </>
  );
}

function SyncCoordinator({
  thread,
  ids,
  cached,
}: {
  thread: EnvironmentThreadShell;
  ids: string[];
  cached: Space | undefined;
}) {
  const gt = useGT();
  const environmentId = thread.environmentId;
  const threadId = thread.id;
  const writable = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const dispatch = useOrchestrationCommand(tagCommand, { reportFailure: false });
  const rename = useOrchestrationCommand(threadEnvironment.updateMetadata, {
    reportFailure: false,
  });
  const read = useAtomCommand(readCommand, { reportFailure: false });
  const find = useAtomCommand(findCommand, { reportFailure: false });
  const sync = useEffectEvent(async (signal: AbortSignal, canWrite: boolean) => {
    async function tag(id: string, tagged: boolean) {
      if (signal.aborted || !canWrite) return;
      const result = await dispatch({
        environmentId,
        input: {
          type: "thread.tag.set",
          commandId: CommandId.make(randomUUID()),
          threadId,
          tag: prefix + id,
          tagged,
        },
      });
      if (result._tag === "Failure") throw squashAtomCommandFailure(result);
    }
    async function brief(id: string) {
      const result = await read(
        {
          environmentId,
          input: {
            threadId,
            itemId: TurnItemId.make("turn-item:message:" + encodeURIComponent(id)),
          },
        },
        { signal },
      );
      if (result._tag === "Failure") throw squashAtomCommandFailure(result);
      const item = result.value.item;
      if (
        !item ||
        item.type !== "user_message" ||
        item.createdBy !== "user" ||
        item.creationSource !== "web" ||
        item.threadId !== threadId ||
        item.messageId !== id ||
        item.senderThreadId ||
        item.linkedSender
      )
        return null;
      return item.text;
    }
    const latest = ids.at(-1);
    const pending = cached?.pending;
    if (cached && pending && (latest === cached.briefId || latest === pending.id)) {
      if (pending.ending) {
        if (!ids.length) saveSpace(cached, true);
        for (const id of ids) await tag(id, false);
        return;
      }
      if (latest !== pending.id) {
        await tag(pending.id, true);
        return;
      }
    }
    if (latest) {
      if (cached?.briefId !== latest || pending) {
        const text = await brief(latest);
        if (signal.aborted) return;
        const remote = text && readSpaceBrief(thread, text);
        if (!remote) throw new Error("Invalid channel brief");
        saveSpace({ ...remote, briefId: latest });
        return;
      }
      // Thread mentions search titles. Wait until the live tag confirms the saved Space name.
      if (ids.length === 1 && canWrite && thread.title !== cached.name) {
        const result = await rename({ environmentId, input: { threadId, title: cached.name } });
        if (result._tag === "Failure") throw squashAtomCommandFailure(result);
        return;
      }
      // The server appends tags in order. Publish the new pointer before retiring the old one.
      for (const id of ids.slice(0, -1)) await tag(id, false);
      return;
    }
    if (!cached) return;
    if (cached.briefId) {
      saveSpace(cached, true);
      return;
    }
    if (!canWrite) return;
    // Only a pre-sync local Space can initiate migration. Never infer one from a title or an untagged chat.
    const found = await find(
      { environmentId, input: { threadId, query: "[N3 Space ", offset: -1 } },
      { signal },
    );
    if (signal.aborted) return;
    if (found._tag === "Failure") throw squashAtomCommandFailure(found);
    const id = found.value.match?.entryId;
    if (!id || !uuid.test(id)) throw new Error("No Space brief");
    const text = await brief(id);
    if (signal.aborted) return;
    if (text?.startsWith("[N3 Space ended] ")) {
      saveSpace(cached, true);
      return;
    }
    const legacy = text && readSpaceBrief(thread, text);
    if (
      !legacy ||
      legacy.name !== cached.name ||
      legacy.goal !== cached.goal ||
      legacy.instructions !== cached.instructions
    )
      throw new Error("Channel settings do not match");
    await tag(id, true);
  });
  const failed = useEffectEvent(() =>
    toastManager.add({
      type: "warning",
      title: gt`Could not sync Channel settings for ${{ name: thread.title }}`,
      description: gt`Your conversation is unchanged. Reload to retry syncing.`,
    }),
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reconcile each live tag revision once, cancelling outstanding reads when it changes
  useEffect(() => {
    const controller = new AbortController();
    void sync(controller.signal, writable).catch(() => {
      if (!controller.signal.aborted) failed();
    });
    return () => controller.abort();
  }, [writable]);
  return null;
}
