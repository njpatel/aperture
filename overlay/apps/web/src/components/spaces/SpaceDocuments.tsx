import { useSpaceScroll } from "./SpaceLibrary";
import { useState } from "react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { createEnvironmentRpcQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import { ORCHESTRATION_V2_WS_METHODS } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { connectionAtomRuntime } from "../../connection/runtime";
import { useThreadActions } from "../../hooks/useThreadActions";
import { orchestrationEnvironment } from "../../state/orchestration";
import { useEnvironmentQuery } from "../../state/query";
import ChatMarkdown from "../ChatMarkdown";
import { Button } from "../ui/button";
import type { Artifact } from "./SpaceContext";

const history = createEnvironmentRpcQueryAtomFamily(connectionAtomRuntime, {
  label: "n3:archived-space-messages",
  tag: ORCHESTRATION_V2_WS_METHODS.getThreadProjection,
  staleTimeMs: 0,
  idleTtlMs: 0,
});

export function SpaceDocument({
  artifact,
  scrollKey,
  source,
  openSource,
  remove,
}: {
  artifact: Artifact;
  scrollKey: string;
  source: EnvironmentThreadShell;
  openSource: () => void;
  remove: () => void;
}) {
  const gt = useGT();
  const { environmentId, threadId } = artifact.source;
  const query = useEnvironmentQuery(
    orchestrationEnvironment.turnItem({
      environmentId,
      input: { threadId, itemId: artifact.itemId },
    }),
  );
  const item = query.data?.item;
  const valid =
    item?.type === "assistant_message" && item.threadId === threadId && item.id === artifact.itemId;
  const scroll = useSpaceScroll(valid ? scrollKey : scrollKey + ":loading");
  return (
    <>
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border/60 px-4 py-2 text-sm">
        <span className="shrink-0 text-muted-foreground">
          <T>From</T>
        </span>
        <button
          type="button"
          className="mr-auto cursor-pointer truncate text-left hover:underline"
          onClick={openSource}
        >
          {source.title}
        </button>
        <Button
          size="compact"
          variant="ghost-muted"
          onClick={remove}
          title={gt`Keep the original message`}
        >{gt`Remove from artifacts`}</Button>
      </header>
      <article ref={scroll} className="scrollbar-gutter-both min-h-0 flex-1 overflow-auto">
        <div className="mx-auto max-w-3xl px-6 py-8">
          {valid ? (
            <ChatMarkdown text={item.text} cwd={undefined} threadRef={artifact.source} />
          ) : query.isPending ? (
            gt`Opening artifact…`
          ) : (
            <div role="alert">
              {query.error ?? gt`The original message is unavailable.`}{" "}
              <Button size="compact" variant="outline" onClick={query.refresh}>{gt`Retry`}</Button>
            </div>
          )}
        </div>
      </article>
    </>
  );
}

export function ArchivedWorker({
  thread,
  restored,
}: {
  thread: EnvironmentThreadShell;
  restored: () => void;
}) {
  const gt = useGT();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { unarchiveThread } = useThreadActions();
  const ref = scopeThreadRef(thread.environmentId, thread.id);
  const query = useEnvironmentQuery(
    history({
      environmentId: thread.environmentId,
      input: { threadId: thread.id, fields: ["messages"], acceptPrunedOffWindowMessages: true },
    }),
  );
  const messages = query.data?.messages.filter(
    (m) =>
      m.threadId === thread.id && (m.role === "assistant" || m.role === "user") && m.text.trim(),
  );
  const restore = async () => {
    setBusy(true);
    const result = await unarchiveThread(ref, { navigate: true });
    setBusy(false);
    if (result._tag === "Success") restored();
    else setFailed(true);
  };
  return (
    <>
      <div className="scrollbar-gutter-both min-h-0 flex-1 overflow-auto">
        <div className="mx-auto max-w-3xl space-y-6 px-6 py-8">
          <h2 className="text-lg font-semibold">{thread.title}</h2>
          <p className="text-xs text-muted-foreground">
            <T>Recent messages from this archived thread</T>
          </p>
          {query.error ? (
            <div role="alert">
              {query.error}{" "}
              <Button variant="outline" size="compact" onClick={query.refresh}>{gt`Retry`}</Button>
            </div>
          ) : query.isPending ? (
            gt`Loading messages…`
          ) : !messages?.length ? (
            gt`No recent messages available.`
          ) : (
            messages.map((m) => (
              <div key={m.id}>
                {m.role === "assistant" ? (
                  <ChatMarkdown text={m.text} cwd={undefined} environmentId={ref.environmentId} />
                ) : (
                  <div className="rounded-xl bg-muted p-3 text-sm whitespace-pre-wrap wrap-anywhere">
                    {m.text}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
      <div className="flex items-center justify-center gap-2 border-t border-border py-4">
        {failed && (
          <span role="alert">
            <T>Could not unarchive this thread.</T>
          </span>
        )}
        <Button disabled={busy} onClick={() => void restore()}>{gt`Unarchive to continue`}</Button>
      </div>
    </>
  );
}
