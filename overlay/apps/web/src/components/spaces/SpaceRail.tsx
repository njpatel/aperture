import { channelLabel } from "./channelLabel";
import { useAtomValue } from "@effect/atom-react";
import { liveShellEnvironmentIdsAtom } from "../../state/shell";
import { ChannelPeek } from "./ChannelPeek";
import { libraryKey, useSpaceScroll } from "./SpaceLibrary";
import { spaceScope } from "./spaces";
import { openContextMenuFromKeyboard } from "../../contextMenuSource";
import { dayEvents } from "./spaceStatus";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  deriveLatestContextWindowSnapshot,
  keptProviderTurns,
  latestProviderTurnTokenUsage,
} from "@t3tools/client-runtime/state/context-window";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  hasUnseenCompletion,
  resolveThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { visibleThreadPullRequests } from "@t3tools/shared/threadPullRequests";
import { Link } from "@tanstack/react-router";
import { T, useGT, useMessages } from "gt-react";
import {
  ChevronRightIcon,
  CircleDotIcon,
  EllipsisIcon,
  FileTextIcon,
  FolderGit2Icon,
  GaugeIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { create } from "zustand";
import { useNowMinute } from "../../hooks/useNowMinute";
import { cn } from "../../lib/utils";
import {
  useThreadVisibleTurnItems,
  useProjects,
  useQuietThreadProjection,
  useServerConfigs,
} from "../../state/entities";
import { useEnvironmentIdentities, useEnvironmentProviders } from "../../state/environments";
import { formatRelativeTimeLabel } from "../../timestampFormat";
import {
  resolveThreadDetailsLimits,
  resolveThreadHttpQuotas,
} from "../chat/ThreadDetailsUsage.logic";
import { ThreadDetailsUsage, ThreadDetailsContext } from "../chat/ThreadDetailsUsage";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { Button } from "../ui/button";
import { Tooltip, TooltipTrigger, TooltipPopup } from "../ui/tooltip";
import { useRightPanelStore } from "../../rightPanelStore";
import { openSpaceDialog, type Space } from "./spaces";
import { Activity } from "./SpaceActivity";
import { ThreadMark } from "./SpaceMark";
import { artifactKey, type Artifact, type WorkerState } from "./SpaceContext";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import * as Schema from "effect/Schema";
import { shippedAt, spaceStatus, spaceParent, threadKey, type SpaceStatus } from "./spaceStatus";

type Visit = (ref: ScopedThreadRef) => void;
const threadRef = (t: EnvironmentThreadShell) => scopeThreadRef(t.environmentId, t.id);
export function Section({
  title,
  count,
  children,
  collapsed = false,
  disclosure,
  alwaysCount = false,
}: {
  title: string;
  count?: number;
  children: ReactNode;
  collapsed?: boolean;
  alwaysCount?: boolean;
  disclosure?: { closed: boolean; toggle: () => void };
}) {
  const [local, setLocal] = useState(collapsed);
  const closed = disclosure?.closed ?? local;
  return (
    <section aria-label={title} className="mt-3">
      <button
        type="button"
        aria-expanded={!closed}
        onClick={disclosure?.toggle ?? (() => setLocal(!local))}
        className="flex h-7 w-full cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        {title}
        <ChevronRightIcon className={cn("size-3.5", !closed && "rotate-90")} />
        <span className="mx-1 h-px flex-1 bg-foreground/10" />
        <span className="text-xs tabular-nums">
          {closed || !disclosure || alwaysCount ? count : null}
        </span>
      </button>
      {!closed ? children : null}
    </section>
  );
}

function Usage({ thread }: { thread: EnvironmentThreadShell }) {
  const gt = useGT();
  const config = useServerConfigs().get(thread.environmentId);
  const providers = useEnvironmentProviders().get(thread.environmentId) ?? [];
  const projection = useQuietThreadProjection(threadRef(thread))?.projection;
  const provider = projection?.providerThreads.find(
    (t) => t.id === projection.thread.activeProviderThreadId,
  );
  const usage = latestProviderTurnTokenUsage(
    projection ? keptProviderTurns(projection) : [],
    projection,
    provider,
  );
  const context = deriveLatestContextWindowSnapshot(
    projection?.visibleTurnItems ?? [],
    usage,
    provider,
  );
  const sources = config?.usageLimitSources ?? [];
  const instance = thread.providerInstanceId;
  const now = Date.parse(useNowMinute() + ":00Z");
  const limits = resolveThreadDetailsLimits(
    instance,
    thread.modelSelection.model,
    providers,
    sources,
    now,
  );
  const hasLimits =
    (limits?.kind === "pool" ? limits.windows.length > 0 : !!limits?.limits.windows.length) ||
    resolveThreadHttpQuotas(instance, sources).length > 0;
  if (!context && !hasLimits) return null;
  return (
    <Section title={context ? gt`Thread context` : gt`Provider limits`}>
      {context ? (
        <div className="truncate px-2 text-xs text-muted-foreground">{thread.title}</div>
      ) : null}
      <Link
        to="/usage"
        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-accent"
      >
        <GaugeIcon className="size-4 shrink-0" />
        <span className="truncate">{thread.modelSelection.model}</span>
        <ChevronRightIcon className="ml-auto size-3.5 shrink-0" />
      </Link>
      {context ? <ThreadDetailsContext usage={context} /> : null}
      {hasLimits && context ? (
        <h3 className="mt-2 px-2 text-sm font-medium text-muted-foreground">
          <T>Provider limits</T>
        </h3>
      ) : null}
      {hasLimits ? (
        <ThreadDetailsUsage
          environmentId={thread.environmentId}
          providerInstanceId={thread.providerInstanceId}
          model={thread.modelSelection.model}
          providers={providers}
          sources={sources}
        />
      ) : null}
    </Section>
  );
}

function Resources({
  threads,
  visit,
}: {
  threads: readonly EnvironmentThreadShell[];
  visit: Visit;
}) {
  const gt = useGT();
  const panels = useRightPanelStore((s) => s.byThreadKey);
  const [all, setAll] = useState(false);
  const entries = new Map<string, ReactNode>();
  const add = (
    t: EnvironmentThreadShell,
    key: string,
    label: string,
    icon: ReactNode,
    action: () => void,
  ) => {
    if (entries.has(key)) return;
    entries.set(
      key,
      <button
        key={key}
        type="button"
        onClick={() => {
          action();
          visit(threadRef(t));
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground"
      >
        {icon}
        <span className="truncate">{label}</span>
      </button>,
    );
  };
  for (const t of threads) {
    const ref = threadRef(t);
    for (const pr of visibleThreadPullRequests(t.pullRequests)) {
      add(
        t,
        pr.url,
        "#" + pr.number + " " + (pr.snapshot?.title ?? pr.repository),
        <PullRequestGlyph.pullRequest />,
        () =>
          useRightPanelStore.getState().openPullRequest(ref, {
            projectId: t.projectId,
            host: pr.host,
            repository: pr.repository,
            number: pr.number,
            url: pr.url,
          }),
      );
    }
    for (const issue of t.issues ?? [])
      add(t, issue.url, issue.displayKey + " " + issue.title, <CircleDotIcon />, () =>
        useRightPanelStore.getState().openIssue(ref, issue),
      );
    for (const file of panels[threadKey(t)]?.surfaces ?? []) {
      if (file.kind !== "file") continue;
      add(
        t,
        JSON.stringify([threadKey(t), file.id]),
        file.relativePath.split("/").pop() || file.relativePath,
        <FileTextIcon />,
        () => useRightPanelStore.getState().activateSurface(ref, file.id),
      );
    }
  }
  if (!entries.size) return null;
  return (
    <Section count={entries.size} title={gt`Files and links`}>
      {Array.from(entries.values()).slice(0, all ? undefined : 5)}
      {entries.size > 5 ? (
        <Button size="sm" variant="ghost-muted" onClick={() => setAll(!all)}>
          {all ? gt`Show less` : gt`Show all`}
        </Button>
      ) : null}
    </Section>
  );
}

// The shell omits message bodies. Keep a short excerpt for visited threads
// without opening a live transcript subscription for every row.
type Excerpts = ReadonlyMap<string, { runId: string; text: string }>;
const useExcerpts = create<{ byThread: Excerpts }>(() => ({ byThread: new Map() }));
function useVisitedExcerpts(selected: EnvironmentThreadShell) {
  const run = selected.latestRun;
  const items = useThreadVisibleTurnItems(run?.status === "completed" ? threadRef(selected) : null);
  const excerpts = useExcerpts((s) => s.byThread);
  const key = threadKey(selected);
  const item =
    run &&
    items.findLast(({ item: i }) => i.type === "assistant_message" && i.runId === run.runId)?.item;
  const text =
    item?.type === "assistant_message" ? item.text.trim().slice(0, 320).replace(/\s+/g, " ") : "";
  const runId = run?.runId;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- remember a short preview after the active transcript unmounts
  useEffect(() => {
    if (!text || !runId) return;
    const byThread = new Map(useExcerpts.getState().byThread);
    byThread.delete(key);
    byThread.set(key, { runId, text });
    if (byThread.size > 128) byThread.delete(byThread.keys().next().value!);
    useExcerpts.setState({ byThread });
  }, [key, runId, text]);
  return excerpts;
}

export function useWorkerStates(
  members: readonly EnvironmentThreadShell[],
  selected: EnvironmentThreadShell,
  scheduled: ReadonlyMap<string, string>,
  minute: string,
) {
  const gt = useGT();
  const excerpts = useVisitedExcerpts(selected);
  const machines = useEnvironmentIdentities();
  const connected = useAtomValue(liveShellEnvironmentIdsAtom);
  const titles: Record<SpaceStatus, string> = {
    attention: gt`Needs you`,
    review: gt`For review`,
    ready: gt`Ready to Ship`,
    working: gt`Running`,
    waiting: gt`Waiting`,
    offline: gt`Disconnected`,
    idle: gt`Idle`,
    scheduled: gt`Scheduled`,
    older: gt`Older than 72h`,
    settled: gt`Settled`,
    archived: gt`Archived`,
  };
  const workers = new Map<string, WorkerState>();
  for (const t of members) {
    const key = threadKey(t);
    const state =
      !t.archivedAt && !connected.has(t.environmentId)
        ? "offline"
        : spaceStatus(t, minute, scheduled.has(key));
    const status = resolveThreadListStatus(t);
    const hint =
      status === "approval"
        ? gt`Approval requested`
        : status === "input"
          ? gt`Waiting for your reply`
          : status === "request"
            ? gt`Guest message pending`
            : status === "limited"
              ? gt`Usage limit reached`
              : status === "failed"
                ? gt`Run failed`
                : t.hasActionableProposedPlan
                  ? gt`Plan ready for review`
                  : null;
    const excerpt = excerpts.get(key);
    const detail =
      (state === "offline" &&
        (machines.find((m) => m.environmentId === t.environmentId)?.label ?? t.environmentId)) ||
      (!t.archivedAt && hint) ||
      (state === "waiting" && t.blockedOnThreadWait && gt`Waiting for another thread`) ||
      (state === "scheduled" && (scheduled.get(key) || gt`Snoozed`)) ||
      (state === "ready" && gt`Approved · Checks passed`) ||
      (shippedAt(t) && state !== "working" && gt`Pull request merged`) ||
      t.source.latestVisibleMessage?.text?.trim() ||
      (excerpt && excerpt.runId === t.latestRun?.runId ? excerpt.text : null) ||
      t.goal?.objective ||
      (t.branch && t.branch !== "main" ? t.branch : t.modelSelection.model);

    workers.set(key, { thread: t, status: state, label: titles[state], detail });
  }
  return { titles, workers };
}

function ThreadRows({
  workers,
  rows,
  currentKey,
  menu,
  closed,
  toggle,
  open,
  now,
}: {
  workers: ReadonlyMap<string, WorkerState>;
  rows: EnvironmentThreadShell[];
  currentKey: string;
  menu: (key: string, e: React.MouseEvent) => void;
  closed: Record<string, boolean>;
  toggle: (key: string) => void;
  open: (key: string) => void;
  now: number;
}) {
  const gt = useGT();
  const messages = useMessages();
  const byKey = new Map(rows.map((t) => [threadKey(t), t]));
  const children = new Map<string, EnvironmentThreadShell[]>();
  const roots: EnvironmentThreadShell[] = [];
  for (const row of rows) {
    const parent = spaceParent(row);
    if (parent && byKey.has(parent)) {
      const group = children.get(parent) ?? [];
      group.push(row);
      children.set(parent, group);
    } else roots.push(row);
  }
  const seen = new Set<string>();
  function renderRow(t: EnvironmentThreadShell, depth: number): ReactNode {
    const key = threadKey(t);
    if (seen.has(key)) return null;
    seen.add(key);
    const active = currentKey === key;
    const detail = workers.get(key)?.detail;
    const parent = workers.get(spaceParent(t) ?? "")?.thread;
    const branch = "children:" + key;
    const descendants = children.get(key);
    const nested = descendants?.map((child) => renderRow(child, depth + 1));
    return (
      <div
        key={key}
        className={cn(depth > 0 && depth <= 3 && "ml-4 border-l border-foreground/15 pl-1")}
      >
        <div className="flex min-w-0 items-center" data-channel-row={key}>
          <Tooltip>
            <TooltipTrigger
              render={<button type="button" />}
              data-space-row={key}
              onContextMenu={(e) => menu(key, e)}
              onKeyDown={openContextMenuFromKeyboard}
              aria-current={active ? "page" : undefined}
              onClick={() => open(key)}
              className={cn(
                "flex min-w-0 flex-1 cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm leading-4.5 hover:bg-sidebar-row-hover",
                active && "bg-primary/15 hover:bg-primary/15",
              )}
            >
              <span className="mt-px">
                <ThreadMark thread={t} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "flex-1 truncate",
                      hasUnseenCompletion(t) ? "font-semibold" : "font-medium",
                    )}
                  >
                    {t.title}
                  </span>
                  {visibleThreadPullRequests(t.pullRequests).length ? (
                    <PullRequestGlyph.pullRequest className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : null}
                  <span className="text-2xs text-muted-foreground tabular-nums">
                    {formatRelativeTimeLabel(t.updatedAt, now, messages)}
                  </span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">{detail}</span>
              </span>
            </TooltipTrigger>
            <TooltipPopup side="left" className="max-w-xs wrap-anywhere">
              <div className="font-medium">{t.title}</div>
              <div className="line-clamp-4">{detail}</div>
            </TooltipPopup>
          </Tooltip>
          {!t.archivedAt && workers.get(key)?.status !== "offline" && (
            <ChannelPeek thread={t} open={() => open(key)} />
          )}
          {descendants && (
            <Button
              size="icon-xs"
              variant="ghost-muted"
              aria-expanded={!closed[branch]}
              aria-label={gt`Toggle children of ${{ title: t.title }}`}
              onClick={() => toggle(branch)}
            >
              <ChevronRightIcon className={cn(!closed[branch] && "rotate-90")} />
            </Button>
          )}
        </div>
        {parent && !byKey.has(threadKey(parent)) && (
          <button
            type="button"
            className="ml-8 block max-w-[80%] cursor-pointer truncate text-xs text-muted-foreground hover:underline"
            onClick={() => open(threadKey(parent))}
          >
            ↳ {parent.title}
          </button>
        )}
        {!closed[branch] && nested}
      </div>
    );
  }
  return (
    <>
      {roots.map((t) => renderRow(t, 0))}
      {rows.map((t) => renderRow(t, 0))}
    </>
  );
}

const useDays = create<Record<string, number | null>>(() => ({}));
const Sections = Schema.Record(Schema.String, Schema.Boolean);
export function SpaceRail({
  space,
  coordinator,
  members,
  selected,
  visit,
  open,
  activeKey: key,
  sideKey,
  menu,
  artifacts,
  updates,
  states,
}: {
  space: Space;
  coordinator: EnvironmentThreadShell;
  members: readonly EnvironmentThreadShell[];
  selected: EnvironmentThreadShell;
  visit: Visit;
  open: (key: string, split?: boolean) => void;
  activeKey: string;
  sideKey: string | null;
  menu: (key: string, e: React.MouseEvent) => void;
  artifacts: readonly Artifact[];
  updates: ReactNode;
  states: ReturnType<typeof useWorkerStates>;
}) {
  const gt = useGT();
  const messages = useMessages();
  const now = Date.parse(useNowMinute() + ":00Z");
  const [closed, setClosed] = useLocalStorage(
    "n3:sections:v1:" + scopedThreadKey(space.coordinator) + ":" + space.groupId,
    {},
    Sections,
  );
  const scope = spaceScope(space);
  const day = useDays((s) => s[scope] ?? null);
  const setDay = (value: number | null) => useDays.setState({ [scope]: value });
  const scroll = useSpaceScroll(scope + ":rail:" + (day ?? "all"));
  const toggle = (id: string) => setClosed((prev) => ({ ...prev, [id]: !prev[id] }));
  const sources = new Map([coordinator, ...members].map((t) => [threadKey(t), t.title]));
  const project = useProjects().find(
    (p) => p.environmentId === coordinator.environmentId && p.id === coordinator.projectId,
  );
  const machine = useEnvironmentIdentities().find(
    (m) => m.environmentId === coordinator.environmentId,
  );
  const expanded = !!closed.goal;
  const { workers, titles } = states;
  const groups = new Map<SpaceStatus, EnvironmentThreadShell[]>();
  for (const t of [...members, coordinator].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )) {
    const status = workers.get(threadKey(t))!.status;
    if (t === coordinator && status !== "attention" && status !== "review") continue;
    const group = groups.get(status) ?? [];
    group.push(t);
    groups.set(status, group);
  }

  const activity = members.map((t) => ({
    thread: t,
    createdAt: t.createdAt,
    archivedAt: t.archivedAt,
    shippedAt: shippedAt(t),
    settledAt: workers.get(threadKey(t))?.status === "settled" ? t.settledAt : null,
  }));
  const events = day === null ? null : dayEvents(activity, day);
  const eventLabels = { created: gt`Created`, shipped: gt`Shipped`, archived: gt`Archived` };
  const rowProps = { workers, currentKey: key, open, now, closed, toggle, menu };
  const focused = useRef<{ node: HTMLElement; key: string; peek: boolean } | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- moving between status sections remounts the focused row
  useLayoutEffect(() => {
    const last = focused.current;
    const rail = scroll.current;
    if (!rail || !last || last.node.isConnected) return;
    focused.current = null;
    if (!workers.has(last.key) || rail.ownerDocument.activeElement !== rail.ownerDocument.body)
      return;
    const row = Array.from(rail.querySelectorAll<HTMLElement>("[data-space-row]")).find(
      (r) => r.dataset.spaceRow === last.key,
    );
    if (!row) return;
    const peek = row.parentElement?.querySelector<HTMLElement>("[data-slot=popover-trigger]");
    (last.peek && peek ? peek : row).focus({ preventScroll: true });
  }, [scroll, workers]);

  return (
    <aside
      ref={scroll}
      onFocusCapture={(event) => {
        const node = event.target;
        const id = node.closest<HTMLElement>("[data-channel-row]")?.dataset.channelRow;
        focused.current = id ? { node, key: id, peek: !node.dataset.spaceRow } : null;
      }}
      onBlurCapture={(event) => {
        if (event.relatedTarget) focused.current = null;
      }}
      aria-label={gt`Channel threads`}
      className="flex min-h-0 [&>*]:shrink-0 w-[clamp(17.5rem,23vw,22rem)] shrink-0 flex-col overflow-y-auto overscroll-contain bg-sidebar px-2 pb-6 text-sidebar-foreground max-[960px]:max-h-[75vh] max-[960px]:w-full"
    >
      <div className="px-2 text-sm">
        <div className="drag-region flex h-(--workspace-topbar-height) items-center justify-between gap-2 wco:pr-(--workspace-native-controls-inset)">
          <h2 className="truncate text-sm font-semibold">{channelLabel(space.name)}</h2>
          <Button
            variant="ghost-muted"
            size="icon-xs"
            aria-label={gt`Channel settings`}
            onClick={() => openSpaceDialog(coordinator)}
          >
            <EllipsisIcon />
          </Button>
        </div>
        <button
          type="button"
          onClick={() => toggle("goal")}
          aria-expanded={expanded}
          className={cn(
            "block cursor-pointer text-left leading-relaxed wrap-anywhere",
            !expanded && "line-clamp-4",
          )}
        >
          {space.goal}
        </button>
        <div className="mt-2 flex items-center gap-1.5 text-muted-foreground">
          <FolderGit2Icon className="size-4 shrink-0" />
          <span className="truncate">
            {project && !project.isScratch ? project.title : gt`No project`}
          </span>
          <span className="ml-auto truncate text-xs">{machine?.label}</span>
        </div>
        {updates}
        {members.length ? (
          <Section
            title={gt`Activity`}
            disclosure={{
              closed: !!closed.chart && day === null,
              toggle: () => {
                if (day !== null) setDay(null);
                setClosed((prev) => ({ ...prev, chart: day !== null || !prev.chart }));
              },
            }}
          >
            <Activity members={activity} selectedDay={day} onDay={setDay} now={now} />
          </Section>
        ) : null}
      </div>
      {day !== null && events ? (
        <div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-1 px-2 text-xs font-medium">
            <span>
              {new Date(day).toLocaleDateString(undefined, {
                timeZone: "UTC",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}{" "}
              UTC
            </span>
            <Button
              variant="ghost-muted"
              size="compact"
              onClick={() => setDay(null)}
            >{gt`Show All Threads`}</Button>
          </div>
          {Object.values(events).every((rows) => !rows.length) && (
            <p className="p-3 text-sm text-muted-foreground">{gt`No thread activity on this day.`}</p>
          )}
          {(["created", "shipped", "archived"] as const).map((k) =>
            events[k].length ? (
              <Section title={eventLabels[k]} count={events[k].length} key={k}>
                <ThreadRows {...rowProps} rows={events[k].map((e) => e.thread)} />
              </Section>
            ) : null,
          )}
        </div>
      ) : (
        <>
          {members.length === 0 ? (
            <p className="px-2 py-5 text-sm text-muted-foreground">
              <strong className="mb-1 block font-medium text-foreground">
                <T>No Threads Yet</T>
              </strong>
              <T>Ask the coordinator to start a thread. It will appear here.</T>
            </p>
          ) : null}
          {(Object.keys(titles) as SpaceStatus[]).map((status) => {
            const rows = groups.get(status);
            if (!rows) return null;
            const isClosed =
              closed[status] ??
              (status === "older" || status === "settled" || status === "archived");
            return (
              <Section
                key={status}
                title={titles[status]}
                count={rows.length}
                alwaysCount
                disclosure={{
                  closed: isClosed,
                  toggle: () => setClosed((prev) => ({ ...prev, [status]: !isClosed })),
                }}
              >
                <ThreadRows {...rowProps} rows={rows} />
              </Section>
            );
          })}
          {artifacts.length > 0 && (
            <Section
              title={gt`Artifacts`}
              alwaysCount
              count={artifacts.length}
              disclosure={{ closed: !!closed.artifacts, toggle: () => toggle("artifacts") }}
            >
              {artifacts.slice(0, 5).map((a) => {
                const id = artifactKey(a);
                return (
                  <button
                    type="button"
                    key={id}
                    data-space-row={id}
                    onClick={(e) => open(id, e.altKey)}
                    onContextMenu={(e) => menu(id, e)}
                    onKeyDown={openContextMenuFromKeyboard}
                    aria-current={key === id || sideKey === id ? "page" : undefined}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sidebar-row-hover aria-[current=page]:bg-primary/15"
                  >
                    <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{a.title}</span>
                      {scopedThreadKey(a.source) !== threadKey(coordinator) && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {sources.get(scopedThreadKey(a.source))}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatRelativeTimeLabel(a.savedAt, now, messages)}
                    </span>
                  </button>
                );
              })}
              <div className="pl-6">
                <Button
                  variant="ghost-muted"
                  size="sm"
                  aria-pressed={key === libraryKey}
                  onClick={() => open(libraryKey)}
                >{gt`Show All ${{ count: artifacts.length }}`}</Button>
              </div>
            </Section>
          )}
          <Resources
            threads={[coordinator, ...members.filter((t) => !t.archivedAt)]}
            visit={visit}
          />
          {key === threadKey(selected) && <Usage thread={selected} />}
        </>
      )}
    </aside>
  );
}
