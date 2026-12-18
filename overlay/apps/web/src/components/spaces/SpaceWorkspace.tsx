import { channelLabel } from "./channelLabel";
import { AuthOrchestrationOperateScope } from "@t3tools/contracts";
import { readEnvironmentScope } from "../../state/session";
import { threadChipCopyTarget } from "@t3tools/client-runtime/thread-reference";
import { copyThreadReference } from "../../lib/copyThreadReference";
import { configuredHostedAppUrl } from "../../hostedPairing";
import { useThreadActions } from "../../hooks/useThreadActions";
import { openContextMenuFromKeyboard } from "../../contextMenuSource";
import { useStableCallback } from "../../hooks/useStableCallback";
import { SpaceLibrary, libraryKey, updateLibrary } from "./SpaceLibrary";
import { showSpaceMenu, type SpaceAction } from "./spaceMenus";
import {
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogHeader,
  DialogPanel,
  DialogFooter,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { toastManager } from "../ui/toast";
import { spaceScope, openSpaceDialog } from "./spaces";
import { Menu, MenuTrigger, MenuPopup, MenuItem } from "../ui/menu";
import { threadKey } from "./spaceStatus";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";
import { LibraryIcon, PlusIcon, FileTextIcon, PanelRightIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { useNowMinute } from "../../hooks/useNowMinute";
import { useSpaceMembers } from "./SpaceMembers";
import { SpaceContext, artifactKey, useSpaceArtifacts, type Artifact } from "./SpaceContext";
import { ArchivedWorker, SpaceDocument } from "./SpaceDocuments";
import { ThreadMark } from "./SpaceMark";
import { buildThreadRouteParams } from "../../threadRoutes";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { rememberSpaceTab, SpaceTabCloseContext, type Space, useSpaceUI } from "./spaces";
import { COLLAPSED_SIDEBAR_TITLEBAR_INSET_CLASS } from "../../workspaceTitlebar";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useChannelVisit, ChannelUpdates } from "./ChannelUpdates";
import { SpaceRail, useWorkerStates } from "./SpaceRail";
import { SpaceTab, navigateTabs } from "./SpaceTabs";
export function SpaceWorkspace({
  space,
  coordinator,
  current,
  children,
}: {
  space: Space;
  coordinator: EnvironmentThreadShell;
  current: ScopedThreadRef;
  children: ReactNode;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const narrow = useMediaQuery({ max: 960 });
  const [collapsed, setCollapsed] = useState(false);
  const [sheet, setSheet] = useState(false);
  const { members, scheduled } = useSpaceMembers(space);
  const currentKey = scopedThreadKey(current);
  const pinnedKey = scopedThreadKey(space.coordinator);
  const scope = spaceScope(space);
  const openKeys = useSpaceUI((s) => s.tabs[scope]) ?? [];
  const splitKeys = useSpaceUI((s) => s.splits[scope]) ?? [];
  const messages = useMessages();
  const { unarchiveThread } = useThreadActions();
  const [rename, setRename] = useState<{ title: string; commit: (title: string) => void } | null>(
    null,
  );
  const [ratio, setRatio] = useState(50);

  const byKey = new Map(members.map((t) => [threadKey(t), t]));
  const selected = byKey.get(currentKey) ?? coordinator;
  const states = useWorkerStates(
    [...members, coordinator],
    selected,
    scheduled,
    useNowMinute() + ":00Z",
  );
  const [pins, setPins] = useSpaceArtifacts(space);
  const checkpoint = useChannelVisit(scope, states.workers);
  const sources = new Map(byKey).set(pinnedKey, coordinator);
  const artifacts = pins.filter((a) => sources.has(scopedThreadKey(a.source)));
  const documents = new Map(artifacts.map((a) => [artifactKey(a), a]));
  const library = artifacts.map((a) => {
    const source = scopedThreadKey(a.source);
    return {
      id: artifactKey(a),
      title: a.title,
      source,
      thread: sources.get(source)!.title,
      savedAt: a.savedAt,
    };
  });
  const split = narrow ? [] : splitKeys.filter((k) => documents.has(k));
  const splitFocus = useSpaceUI((s) => s.splitFocus[scope]);
  const side = splitFocus && split.includes(splitFocus) ? splitFocus : split.at(-1);
  const focus = useSpaceUI((state) => state.focus[scope]);
  const extra = focus?.anchor === currentKey ? focus.key : null;
  const artifact = extra ? documents.get(extra) : undefined;
  const archive = extra ? byKey.get(extra) : undefined;
  const activeKey =
    extra && (extra === libraryKey || artifact || archive?.archivedAt) ? extra : currentKey;
  const order = [...new Set([...openKeys, ...(narrow ? splitKeys : [])])].filter(
    (k) => !split.includes(k) && (k === libraryKey || byKey.has(k) || documents.has(k)),
  );
  if (currentKey !== pinnedKey && byKey.has(currentKey) && !order.includes(currentKey))
    order.push(currentKey);
  if (activeKey !== pinnedKey && !order.includes(activeKey)) order.push(activeKey);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keep the open thread order when arriving from the sidebar or history
  useLayoutEffect(() => {
    if (openKeys.includes(currentKey) || currentKey === pinnedKey || !byKey.has(currentKey)) return;
    useSpaceUI.setState((state) => ({
      tabs: { ...state.tabs, [scope]: [...openKeys, currentKey] },
    }));
  }, [byKey, currentKey, openKeys, pinnedKey, scope]);
  const {
    groupId,
    coordinator: { environmentId: ownerEnv, threadId: ownerId },
  } = space;
  const { environmentId, threadId } = current;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- persist navigation per device without changing the coordinator or shared settings
  useLayoutEffect(() => {
    rememberSpaceTab(
      { groupId, coordinator: scopeThreadRef(ownerEnv, ownerId) },
      scopeThreadRef(environmentId, threadId),
    );
  }, [groupId, ownerEnv, ownerId, environmentId, threadId]);
  function focusTab(key: string | null) {
    useSpaceUI.setState((state) => ({
      focus: { ...state.focus, [scope]: key ? { key, anchor: currentKey } : null },
      ...(key && !state.tabs[scope]?.includes(key)
        ? { tabs: { ...state.tabs, [scope]: [...(state.tabs[scope] ?? []), key] } }
        : {}),
    }));
  }
  const visit = async (ref: ScopedThreadRef) => {
    setSheet(false);
    focusTab(null);
    if (scopedThreadKey(ref) !== currentKey)
      await navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(ref) });
  };
  function setOrder(keys: readonly string[]) {
    useSpaceUI.setState((s) => ({ tabs: { ...s.tabs, [scope]: keys } }));
  }
  function setSplit(keys: readonly string[], selected: string | null = null) {
    useSpaceUI.setState((s) => ({
      splits: { ...s.splits, [scope]: keys },
      splitFocus: {
        ...s.splitFocus,
        [scope]: selected ?? (side && keys.includes(side) ? side : null),
      },
    }));
  }
  function open(key: string, inSplit = false) {
    setSheet(false);
    const t = sources.get(key);
    if (t && !t.archivedAt) return visit(scopeThreadRef(t.environmentId, t.id));
    if (documents.has(key)) {
      updateLibrary(scope, { selected: key });
      if (!narrow && (inSplit || split.includes(key))) {
        setSplit(splitKeys.includes(key) ? splitKeys : [...splitKeys, key], key);
        if (activeKey === key) focusTab(order.includes(libraryKey) ? libraryKey : null);
        setOrder(openKeys.filter((k) => k !== key));
        return;
      }
      if (narrow && splitKeys.includes(key)) setSplit(splitKeys.filter((k) => k !== key));
    }
    if (t || documents.has(key) || key === libraryKey) focusTab(key);
  }
  const closeMany = async (keys: readonly string[]) => {
    const removed = new Set(keys.filter((k) => k !== pinnedKey));
    const remaining = order.filter((k) => !removed.has(k));
    const index = order.indexOf(activeKey);
    const nextSide =
      side && removed.has(side)
        ? (split.slice(split.indexOf(side) + 1).find((k) => !removed.has(k)) ??
          split.filter((k) => !removed.has(k)).at(-1) ??
          null)
        : side;
    const next = removed.has(activeKey)
      ? (order.slice(index + 1).find((k) => !removed.has(k)) ?? remaining.at(-1) ?? pinnedKey)
      : activeKey;
    const target = sources.get(next);
    const anchor =
      target && !target.archivedAt ? next : removed.has(currentKey) ? pinnedKey : currentKey;
    const dest = sources.get(anchor) ?? coordinator;
    if (anchor !== currentKey)
      await navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(scopeThreadRef(dest.environmentId, dest.id)),
      });
    useSpaceUI.setState((s) => ({
      tabs: { ...s.tabs, [scope]: (s.tabs[scope] ?? order).filter((k) => !removed.has(k)) },
      splits: { ...s.splits, [scope]: (s.splits[scope] ?? []).filter((k) => !removed.has(k)) },
      splitFocus: { ...s.splitFocus, [scope]: nextSide ?? null },
      focus: { ...s.focus, [scope]: next === anchor ? null : { key: next, anchor } },
    }));
  };
  const closeTab = (key: string) => closeMany([key]);
  function remove(key: string) {
    setPins((prev) => prev.filter((a) => artifactKey(a) !== key));
    void closeTab(key);
  }
  function move(key: string, to: number) {
    if (!order.includes(key) || to < 0 || to >= order.length) return;
    const remaining = order.filter((k) => k !== key);
    remaining.splice(to, 0, key);
    setOrder(remaining);
  }
  const shortcut = useStableCallback((e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      e.repeat ||
      e.isComposing ||
      document.querySelector('[role="dialog"][data-open]')
    )
      return;
    if (
      activeKey !== currentKey &&
      (e.metaKey || e.ctrlKey) &&
      !e.shiftKey &&
      !e.altKey &&
      e.code === "KeyW"
    ) {
      e.preventDefault();
      void closeTab(activeKey);
      return;
    }
    if (e.ctrlKey && e.shiftKey && !e.metaKey && !e.altKey && e.code === "KeyS") {
      e.preventDefault();
      open(libraryKey);
    }
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- install the shortcut only while this Space is mounted
  useEffect(() => {
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [shortcut]);
  function menu(key: string, event: React.MouseEvent, tab = false) {
    const t = sources.get(key);
    const doc = documents.get(key);
    const secondary = split.includes(key);
    const strip = secondary ? split : order;
    const pos = strip.indexOf(key);
    const actions: SpaceAction[] = [];
    if (!tab)
      actions.push({ label: pos >= 0 ? gt`Show Tab` : gt`Open in Tab`, run: () => open(key) });
    if (doc) {
      if (!narrow)
        actions.push({
          label: secondary
            ? gt`Move to main pane`
            : pos >= 0
              ? gt`Move to Split`
              : gt`Open in Split`,
          run: () => {
            if (secondary) {
              setSplit(splitKeys.filter((k) => k !== key));
              focusTab(key);
            } else open(key, true);
          },
        });
      const source = scopedThreadKey(doc.source);
      actions.push(
        { label: gt`Open source thread`, run: () => open(source) },
        {
          label: gt`Copy source thread link`,
          run: () =>
            void copyThreadReference(
              threadChipCopyTarget(
                doc.source,
                sources.get(source)!.title,
                configuredHostedAppUrl(),
                messages,
              ),
            ),
        },
        { label: gt`Remove from artifacts`, run: () => remove(key) },
      );
    }
    if (key === pinnedKey)
      actions.push({ label: gt`Channel settings…`, run: () => openSpaceDialog(coordinator) });
    if (t?.archivedAt) {
      const ref = scopeThreadRef(t.environmentId, t.id);
      actions.push(
        {
          label: gt`Copy thread link`,
          run: () =>
            void copyThreadReference(
              threadChipCopyTarget(ref, t.title, configuredHostedAppUrl(), messages),
            ),
        },
        {
          label: gt`Unarchive`,
          disabled: !readEnvironmentScope(t.environmentId, AuthOrchestrationOperateScope),
          run: () =>
            void unarchiveThread(ref).then((result) => {
              if (result._tag === "Failure")
                toastManager.add({ type: "error", title: gt`Could not unarchive this thread.` });
            }),
        },
      );
    }
    if (tab) {
      const close = (label: string, keys: string[]) =>
        actions.push({ label, disabled: !keys.length, run: () => void closeMany(keys) });
      if (key !== pinnedKey) close(gt`Close Tab`, [key]);
      close(
        gt`Close Others`,
        strip.filter((k) => k !== key),
      );
      if (key !== pinnedKey) {
        close(gt`Close to the Right`, strip.slice(pos + 1));
        if (!secondary)
          close(
            gt`Close Archived Threads`,
            order.filter((k) => !!byKey.get(k)?.archivedAt),
          );
        close(gt`Close All`, [...strip]);
        if (!secondary)
          actions.push(
            {
              separatorBefore: true,
              label: gt`Move left`,
              disabled: pos <= 0,
              run: () => move(key, pos - 1),
            },
            {
              label: gt`Move right`,
              disabled: pos === order.length - 1,
              run: () => move(key, pos + 1),
            },
          );
      }
    }
    showSpaceMenu(
      event,
      actions,
      t && !t.archivedAt && key !== pinnedKey
        ? {
            ref: scopeThreadRef(t.environmentId, t.id),
            options: {
              groupId,
              actions,
              rename: (commit) => setRename({ title: t.title, commit }),
            },
          }
        : undefined,
    );
  }
  function interactions(key: string): React.HTMLAttributes<HTMLButtonElement> {
    const movable = key !== pinnedKey && !split.includes(key);
    return {
      onContextMenu: (e) => menu(key, e, true),
      onKeyDown: openContextMenuFromKeyboard,
      draggable: movable,
      onDragStart: (e) => {
        if (movable) e.dataTransfer.setData("application/x-n3-tab", key);
      },
      onDragOver: (e) => {
        if (movable && e.dataTransfer.types.includes("application/x-n3-tab")) e.preventDefault();
      },
      onDrop: (e) => {
        if (movable) {
          e.preventDefault();
          move(e.dataTransfer.getData("application/x-n3-tab"), order.indexOf(key));
        }
      },
    };
  }
  function renderDocument(key: string) {
    const item = documents.get(key);
    return item ? (
      <SpaceDocument
        key={key}
        artifact={item}
        scrollKey={scope + key}
        source={sources.get(scopedThreadKey(item.source))!}
        openSource={() => open(scopedThreadKey(item.source))}
        remove={() => remove(key)}
      />
    ) : null;
  }
  const closeCurrentTab = () => {
    if (activeKey !== pinnedKey) void closeTab(activeKey);
  };
  const save = (a: Artifact) => {
    const key = artifactKey(a);
    setPins((prev) => [a, ...prev.filter((other) => artifactKey(other) !== key)]);
    updateLibrary(scope, { selected: key });
    focusTab(key);
  };
  const label = gt`Channel threads`;
  const rail = (
    <SpaceRail
      space={space}
      coordinator={coordinator}
      members={members}
      selected={selected}
      activeKey={activeKey}
      sideKey={side ?? null}
      artifacts={artifacts}
      states={states}
      updates={<ChannelUpdates visit={checkpoint} workers={states.workers} open={open} />}
      menu={menu}
      open={open}
      visit={visit}
    />
  );
  const toggle = (
    <Button variant="ghost-muted" size="icon-xs" aria-label={label} title={label}>
      <PanelRightIcon />
    </Button>
  );
  return (
    <div className="flex min-w-0 min-h-0 flex-1 overflow-hidden bg-sidebar">
      <div className="flex min-w-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            className={cn(
              "drag-region flex h-(--workspace-topbar-height) shrink-0 items-center gap-2 px-2",
              COLLAPSED_SIDEBAR_TITLEBAR_INSET_CLASS,
              (narrow || collapsed) && "wco:pr-(--workspace-native-controls-inset)",
            )}
          >
            <div
              role="tablist"
              aria-label={gt`Channel tabs`}
              onKeyDown={navigateTabs}
              className="flex min-w-0 flex-1 self-end items-end gap-1"
            >
              <SpaceTab
                label={channelLabel(space.name)}
                interactions={interactions(pinnedKey)}
                active={activeKey === pinnedKey}
                select={() => void visit(space.coordinator)}
              />
              <div
                data-drag-region-clipped-no-drag
                className="flex min-w-0 items-end gap-1 overflow-x-auto p-px pb-0 [scrollbar-width:none]"
              >
                {order.map((key) => {
                  const t = byKey.get(key);
                  const doc = documents.get(key);
                  if (key === libraryKey)
                    return (
                      <SpaceTab
                        key={key}
                        label={gt`Artifacts`}
                        icon={<LibraryIcon />}
                        active={activeKey === key}
                        interactions={interactions(key)}
                        select={() => open(key)}
                        close={() => void closeTab(key)}
                      />
                    );
                  if (doc)
                    return (
                      <SpaceTab
                        key={key}
                        label={doc.title}
                        interactions={interactions(key)}
                        icon={<FileTextIcon />}
                        active={activeKey === key}
                        select={() => open(key)}
                        close={() => void closeTab(key)}
                      />
                    );
                  if (!t) return null;
                  return (
                    <SpaceTab
                      key={key}
                      label={t.title}
                      interactions={interactions(key)}
                      icon={<ThreadMark thread={t} />}
                      active={activeKey === key}
                      select={() => open(key)}
                      close={() => void closeTab(key)}
                    />
                  );
                })}
              </div>
            </div>
            <Menu>
              <MenuTrigger
                render={
                  <Button size="icon-xs" variant="ghost-muted" aria-label={gt`Open Tab`}>
                    <PlusIcon />
                  </Button>
                }
              />
              <MenuPopup align="end">
                <MenuItem onClick={() => open(libraryKey)}>
                  <LibraryIcon />
                  {gt`Artifacts`}
                </MenuItem>
                {library.slice(0, 5).map((item) => (
                  <MenuItem key={item.id} onClick={() => open(item.id)}>
                    <FileTextIcon />
                    <span className="max-w-60 truncate">{item.title}</span>
                  </MenuItem>
                ))}
                {members
                  .filter((t) => !t.archivedAt)
                  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                  .slice(0, 8)
                  .map((t) => (
                    <MenuItem key={threadKey(t)} onClick={() => open(threadKey(t))}>
                      <ThreadMark thread={t} />
                      <span className="max-w-60 truncate">{t.title}</span>
                    </MenuItem>
                  ))}
              </MenuPopup>
            </Menu>
            {narrow ? (
              <Popover open={sheet} onOpenChange={setSheet}>
                <PopoverTrigger render={toggle} />
                <PopoverPopup width="md" align="end" padding="none">
                  {rail}
                </PopoverPopup>
              </Popover>
            ) : (
              <Button
                size="icon-xs"
                variant="ghost-muted"
                aria-label={label}
                title={label}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                <PanelRightIcon />
              </Button>
            )}
          </div>
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background [contain:layout]">
            {activeKey === libraryKey ? (
              <SpaceLibrary scope={scope} items={library} open={open} menu={menu} />
            ) : artifact ? (
              renderDocument(activeKey)
            ) : archive?.archivedAt ? (
              <ArchivedWorker key={activeKey} thread={archive} restored={() => focusTab(null)} />
            ) : (
              <SpaceContext
                value={{
                  coordinatorKey: pinnedKey,
                  currentKey,
                  workers: states.workers,
                  artifacts,
                  save,
                  menu,
                  open,
                }}
              >
                <SpaceTabCloseContext value={closeCurrentTab}>{children}</SpaceTabCloseContext>
              </SpaceContext>
            )}
          </div>
        </div>
        {side && (
          <>
            <div
              role="separator"
              tabIndex={0}
              aria-label={gt`Resize document split`}
              aria-orientation="vertical"
              aria-valuemin={25}
              aria-valuemax={75}
              aria-valuenow={ratio}
              className="relative w-px shrink-0 cursor-col-resize touch-none bg-border after:absolute after:inset-y-0 after:-inset-x-1 hover:bg-primary focus-visible:bg-primary"
              onDoubleClick={() => setRatio(50)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                  e.preventDefault();
                  setRatio(Math.min(75, Math.max(25, ratio + (e.key === "ArrowLeft" ? 5 : -5))));
                }
              }}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  const box = e.currentTarget.parentElement!.getBoundingClientRect();
                  setRatio(
                    Math.min(
                      75,
                      Math.max(25, Math.round((100 * (box.right - e.clientX)) / box.width)),
                    ),
                  );
                }
              }}
            />
            <div
              className="flex min-w-0 flex-col"
              style={{ width: "clamp(min(17rem, 45%), " + ratio + "%, max(55%, 100% - 17rem))" }}
            >
              <div
                role="tablist"
                aria-label={gt`Split documents`}
                onKeyDown={navigateTabs}
                className="flex h-(--workspace-topbar-height) shrink-0 items-end gap-1 overflow-x-auto px-2 [scrollbar-width:none]"
              >
                {split.map((key) => (
                  <SpaceTab
                    key={key}
                    label={documents.get(key)!.title}
                    icon={<FileTextIcon />}
                    interactions={interactions(key)}
                    active={side === key}
                    select={() => open(key)}
                    close={() => void closeTab(key)}
                  />
                ))}
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
                {renderDocument(side)}
              </div>
            </div>
          </>
        )}
      </div>
      {!narrow && !collapsed ? rail : null}
      <Dialog
        open={!!rename}
        onOpenChange={(v) => {
          if (!v) setRename(null);
        }}
      >
        <DialogPopup>
          {rename && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (rename.title.trim()) {
                  rename.commit(rename.title);
                  setRename(null);
                }
              }}
            >
              <DialogHeader>
                <DialogTitle>{gt`Rename thread`}</DialogTitle>
              </DialogHeader>
              <DialogPanel>
                <Input
                  aria-label={gt`Thread title`}
                  value={rename.title}
                  onChange={(e) => setRename({ ...rename, title: e.target.value })}
                />
              </DialogPanel>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRename(null)}
                >{gt`Cancel`}</Button>
                <Button type="submit" disabled={!rename.title.trim()}>{gt`Rename`}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogPopup>
      </Dialog>
    </div>
  );
}
