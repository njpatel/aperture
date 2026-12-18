import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";

type RequestTarget = Pick<
  EnvironmentThreadShell,
  "environmentId" | "id" | "group" | "source" | "archivedAt" | "deletedAt"
>;

export function canReply(
  original: RequestTarget,
  current: RequestTarget | null,
  allowed: boolean,
  live: boolean,
) {
  const pending = original.source.pendingRuntimeRequest;
  const latest = current?.source.pendingRuntimeRequest;
  return Boolean(
    allowed &&
    live &&
    pending &&
    !pending.userOnly &&
    latest &&
    !latest.userOnly &&
    current &&
    !current.archivedAt &&
    !current.deletedAt &&
    original.group &&
    current.group?.id === original.group.id &&
    current.environmentId === original.environmentId &&
    current.id === original.id &&
    latest.id === pending.id &&
    latest.kind === pending.kind,
  );
}
