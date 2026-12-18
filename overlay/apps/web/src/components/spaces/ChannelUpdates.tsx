import { useAtomValue } from "@effect/atom-react";
import { liveShellEnvironmentIdsAtom } from "../../state/shell";
import { DateTime, Schema } from "effect";
import { useGT } from "gt-react";
import { XIcon } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { readLocalStorageValue, writeLocalStorageValue } from "../../hooks/useLocalStorage";
import { useEnvironmentIdentities } from "../../state/environments";
import { Button } from "../ui/button";
import type { WorkerState } from "./SpaceContext";
import { shippedAt } from "./spaceStatus";

const Visits = Schema.Record(Schema.String, Schema.Number);
type Visits = typeof Visits.Type;

// Store a timestamp per machine so visiting offline never marks its work as seen.
export function useChannelVisit(scope: string, workers: ReadonlyMap<string, WorkerState>) {
  const key = "aperture:visit:v1:" + scope;
  const connected = useAtomValue(liveShellEnvironmentIdsAtom);
  const machines = useEnvironmentIdentities();
  const [{ previous, arrived }] = useState(() => ({
    previous: readLocalStorageValue(key, {}, Visits),
    arrived: Date.now(),
  }));
  const [hidden, dismiss] = useState(false);
  const save = useEffectEvent(() => {
    const at = Date.now();
    const ids = new Set(Array.from(workers.values(), ({ thread }) => thread.environmentId));
    const patch = Object.fromEntries(
      [...ids].filter((id) => connected.has(id)).map((id) => [id, at]),
    );
    writeLocalStorageValue(key, (old: Visits) => ({ ...old, ...patch }), {}, Visits);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- save the visit when leaving a channel or closing the window, including while the rail is hidden
  useEffect(() => {
    const record = () => save();
    window.addEventListener("pagehide", record);
    return () => {
      window.removeEventListener("pagehide", record);
      record();
    };
  }, []);
  const missing = machines.filter(
    (m) => previous[m.environmentId] && !connected.has(m.environmentId),
  );
  return { previous, arrived, missing, hidden, dismiss };
}

export function ChannelUpdates({
  visit,
  workers,
  open,
}: {
  visit: ReturnType<typeof useChannelVisit>;
  workers: ReadonlyMap<string, WorkerState>;
  open: (key: string) => void;
}) {
  const gt = useGT();
  const { previous, arrived, missing, hidden, dismiss } = visit;
  const changes = [];
  for (const [key, { thread: t, status, label }] of workers) {
    const since = previous[t.environmentId];
    if (!since || hidden || status === "offline") continue;
    const request = t.source.pendingRuntimeRequest;
    const events = [
      { time: request ? DateTime.toEpochMillis(request.createdAt) : 0, description: label },
      { time: Date.parse(t.archivedAt ?? ""), description: gt`Archived` },
      { time: Date.parse(shippedAt(t) ?? ""), description: gt`Pull request merged` },
      { time: Date.parse(t.settledAt ?? ""), description: gt`Settled` },
      {
        time: Date.parse(t.latestRun?.completedAt ?? ""),
        description: status === "attention" || status === "review" ? label : gt`Run ended`,
      },
      { time: Date.parse(t.createdAt), description: gt`New thread` },
    ];
    const event = events
      .filter((e) => e.time > since && e.time <= arrived)
      .sort((a, b) => b.time - a.time)[0];
    if (event) changes.push({ ...event, key, title: t.title });
  }
  const count = changes.length;
  return (
    <>
      {missing.map((m) => (
        <p
          key={m.environmentId}
          className="mt-2 text-xs text-muted-foreground"
        >{gt`Updates unavailable from ${{ machine: m.label }}.`}</p>
      ))}
      {count > 0 && (
        <div className="mt-3 flex items-start gap-1 rounded-lg bg-accent/50 p-2 text-xs">
          <details className="min-w-0 flex-1">
            <summary className="cursor-pointer py-1 font-medium">{gt`Since your last visit (${{ count }})`}</summary>
            <div className="max-h-48 overflow-y-auto">
              {changes
                .sort((a, b) => b.time - a.time)
                .map((c) => (
                  <button
                    type="button"
                    key={c.key}
                    onClick={() => open(c.key)}
                    className="block w-full truncate rounded px-1 py-1 text-left hover:bg-accent"
                  >
                    {c.title}
                    <span className="block text-muted-foreground">{c.description}</span>
                  </button>
                ))}
            </div>
          </details>
          <Button
            size="icon-xs"
            variant="ghost-muted"
            onClick={() => dismiss(true)}
            aria-label={gt`Dismiss updates`}
          >
            <XIcon />
          </Button>
        </div>
      )}
    </>
  );
}
