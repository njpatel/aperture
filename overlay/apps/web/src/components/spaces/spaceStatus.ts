import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import { effectiveSnoozed, hasQueuedTurnStart } from "@t3tools/client-runtime/state/thread-settled";
import { visibleThreadPullRequests } from "@t3tools/shared/threadPullRequests";

export const threadKey = (t: EnvironmentThreadShell) =>
  scopedThreadKey(scopeThreadRef(t.environmentId, t.id));

export function spaceStatus(thread: EnvironmentThreadShell, now: string, scheduled = false) {
  if (thread.archivedAt) return "archived";
  const status = resolveThreadListStatus(thread);
  if (status === "approval" || status === "input" || status === "request") return "attention";

  if (status === "limited" || status === "failed") return "attention";
  if (thread.hasActionableProposedPlan) return "review";
  if (thread.blockedOnThreadWait || thread.runtime?.status === "waiting") return "waiting";
  if (status === "preparing" || status === "working" || hasQueuedTurnStart(thread, { now }))
    return "working";
  if (effectiveSnoozed(thread, { now })) return "scheduled";
  if (thread.settledOverride === "settled") return "settled";
  if (status === "connecting" || status === "reconnecting" || status === "offline")
    return "offline";
  const prs = visibleThreadPullRequests(thread.pullRequests).filter(
    (p) => p.snapshot?.state === "open",
  );
  if (
    prs.length &&
    prs.every(
      ({ snapshot: p }) =>
        p &&
        !p.isDraft &&
        p.checksState === "passing" &&
        p.reviewDecision === "approved" &&
        p.mergeability === "mergeable" &&
        !p.rebaseRequired,
    )
  )
    return "ready";
  if (scheduled) return "scheduled";
  if (Date.parse(now) - Date.parse(thread.updatedAt) > 72 * 3600_000) return "older";
  return "idle";
}
export type SpaceStatus = ReturnType<typeof spaceStatus>;

export function spaceParent(thread: EnvironmentThreadShell) {
  const origin = thread.delegatedFrom;
  if (origin) return scopedThreadKey(origin);
  const parent =
    thread.lineage.parentThreadId ??
    (thread.forkedFrom?.type === "run" ? thread.forkedFrom.threadId : null);
  return parent ? scopedThreadKey(scopeThreadRef(thread.environmentId, parent)) : null;
}

// A merge is the shipping signal available on a stock T3 backend.
export function shippedAt(t: EnvironmentThreadShell) {
  const prs = visibleThreadPullRequests(t.pullRequests);
  if (prs.some((p) => !p.snapshot || p.snapshot.state === "open")) return null;
  return (
    prs
      .flatMap((p) =>
        p.snapshot?.state === "merged" && p.snapshot.mergedAt ? [p.snapshot.mergedAt] : [],
      )
      .sort()
      .at(-1) ?? null
  );
}

export interface ActivityMember {
  createdAt: string;
  archivedAt: string | null;
  shippedAt: string | null;
  settledAt?: string | null;
}

export function spaceActivity(members: readonly ActivityMember[], now: number) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const length = members.every((t) => Date.parse(t.createdAt) >= +start - 6 * 86400000) ? 7 : 30;
  const bins = Array.from({ length }, (_, i) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + i - length + 1);
    return { day: +date, created: 0, shipped: 0, archived: 0, open: 0 };
  });
  let open = 0;
  for (const t of members) {
    const created = Date.parse(t.createdAt);
    const shipped = t.shippedAt ? Date.parse(t.shippedAt) : null;
    const archived = t.archivedAt ? Date.parse(t.archivedAt) : null;
    const settled = t.settledAt ? Date.parse(t.settledAt) : null;
    if (shipped === null && archived === null && settled === null) open++;
    const dayOf = (time: number) => bins.findLast((b) => b.day <= time);
    const first = dayOf(created);
    if (first) first.created++;
    if (shipped !== null) {
      const b = dayOf(shipped);
      if (b) b.shipped++;
    } else if (archived !== null) {
      const b = dayOf(archived);
      if (b) b.archived++;
    }
    for (const [i, b] of bins.entries()) {
      const end = bins[i + 1]?.day ?? now + 1;
      if (
        created < end &&
        (shipped === null || shipped >= end) &&
        (settled === null || settled >= end) &&
        (archived === null || archived >= end)
      )
        b.open++;
    }
  }
  return {
    bins,
    open,
    shipped: bins.reduce((n, b) => n + b.shipped, 0),
    archived: bins.reduce((n, b) => n + b.archived, 0),
  };
}

export function dayEvents<T extends ActivityMember>(members: readonly T[], day: number) {
  const onDay = (timestamp: string | null) =>
    timestamp !== null && Date.parse(timestamp) >= day && Date.parse(timestamp) < day + 86400000;
  return {
    created: members.filter((t) => onDay(t.createdAt)),
    shipped: members.filter((t) => onDay(t.shippedAt)),
    archived: members.filter((t) => !t.shippedAt && onDay(t.archivedAt)),
  };
}
