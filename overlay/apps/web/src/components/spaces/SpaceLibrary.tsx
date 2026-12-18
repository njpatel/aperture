import { useGT, T } from "gt-react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Columns3,
  FileText,
  LayoutGrid,
  List,
  ListFilter,
  X,
} from "lucide-react";
import { useLayoutEffect, useRef, type MouseEvent } from "react";
import { create } from "zustand";
import { openContextMenuFromKeyboard } from "../../contextMenuSource";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";

export const libraryKey = "n3:artifacts";
export interface LibraryItem {
  id: string;
  title: string;
  source: string;
  thread: string;
  savedAt: string;
}
type Sort = "title" | "thread" | "savedAt";
type LibraryView = {
  query: string;
  grouped: boolean;
  cards: boolean;
  sort: Sort;
  descending: boolean;
  from: string;
  to: string;
  hidden: Partial<Record<Sort, boolean>>;
  collapsed: Record<string, boolean>;
  selected: string | null;
};
const initial: LibraryView = {
  query: "",
  grouped: false,
  cards: false,
  sort: "savedAt",
  descending: true,
  from: "",
  to: "",
  hidden: {},
  collapsed: {},
  selected: null,
};
const useLibrary = create<Record<string, LibraryView>>(() => ({}));
export function updateLibrary(scope: string, patch: Partial<LibraryView>) {
  useLibrary.setState((state) => ({ [scope]: { ...(state[scope] ?? initial), ...patch } }));
}

type Anchor = { top: number; id?: string; offset?: number };
const positions = new Map<string, Anchor>();
export function useSpaceScroll<E extends HTMLElement = HTMLElement>(scope: string) {
  const ref = useRef<E>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- restore the visible row when the pane remounts, even if newer items arrived
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const saved = positions.get(scope);
    const rows = () => Array.from(el.querySelectorAll<HTMLElement>("[data-space-row]"));
    const offset = (row: HTMLElement) =>
      row.getBoundingClientRect().top - el.getBoundingClientRect().top;
    if (saved) {
      const row = saved.id && rows().find((r) => r.dataset.spaceRow === saved.id);
      el.scrollTop = row ? el.scrollTop + offset(row) - (saved.offset ?? 0) : saved.top;
    }
    return () => {
      const row = el.scrollTop > 0 ? rows().find((r) => offset(r) + r.offsetHeight > 0) : undefined;
      positions.delete(scope);
      positions.set(
        scope,
        row
          ? { top: el.scrollTop, id: row.dataset.spaceRow!, offset: offset(row) }
          : { top: el.scrollTop },
      );
      if (positions.size > 128) positions.delete(positions.keys().next().value!);
    };
  }, [scope]);
  return ref;
}

export function SpaceLibrary({
  scope,
  items,
  open,
  menu,
  demo = false,
}: {
  scope: string;
  items: readonly LibraryItem[];
  open: (id: string, split: boolean) => void;
  menu?: (id: string, event: MouseEvent) => void;
  demo?: boolean;
}) {
  const gt = useGT();
  const view = useLibrary((s) => s[scope]) ?? initial;
  const scroll = useSpaceScroll<HTMLDivElement>(scope + ":list");
  function update(patch: Partial<LibraryView>, reset = true) {
    if (reset && scroll.current) scroll.current.scrollTo(0, 0);
    updateLibrary(scope, patch);
  }
  const columns = { title: gt`Title`, thread: gt`Thread`, savedAt: gt`Saved` };
  const visible = (Object.keys(columns) as Sort[]).filter((k) => !view.hidden[k]);
  const terms = view.query.toLocaleLowerCase().trim().split(/\s+/);
  const rows = items
    .filter((item) => {
      const date = item.savedAt.slice(0, 10);
      const text = (item.title + " " + item.thread).toLocaleLowerCase();
      return (
        (!view.from || date >= view.from) &&
        (!view.to || date <= view.to) &&
        terms.every((term) => text.includes(term))
      );
    })
    .sort((a, b) => {
      const order = a[view.sort].localeCompare(b[view.sort], undefined, { numeric: true });
      return (view.descending ? -order : order) || a.id.localeCompare(b.id);
    });
  const groups = new Map<string, LibraryItem[]>();
  for (const item of rows) {
    const key = view.grouped ? item.source : "";
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  const grid = {
    gridTemplateColumns: visible
      .map((k) => (k === "title" ? "minmax(0, 2fr)" : k === "thread" ? "minmax(0, 1fr)" : "6.6rem"))
      .join(" "),
  };
  const filtered = !!(view.query || view.from || view.to);
  const count = rows.length,
    total = items.length;
  const clear = () => update({ query: "", from: "", to: "" });
  return (
    <div
      className="flex min-h-0 flex-1 flex-col bg-background"
      role="region"
      aria-label={gt`Artifact library`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-3">
        <h2 className="text-lg font-semibold">
          <T>Artifacts</T>
        </h2>
        <span className="text-xs text-muted-foreground">
          {demo ? gt`Demo` : gt`Saved on this device`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-5 pb-3">
        <div className="min-w-36 flex-1">
          <Input
            type="search"
            size="sm"
            aria-label={gt`Search artifacts`}
            placeholder={gt`Search titles and threads`}
            value={view.query}
            onChange={(e) => update({ query: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Escape" && view.query) {
                e.stopPropagation();
                update({ query: "" });
              }
            }}
          />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {filtered ? gt`${{ count }} of ${{ total }}` : total}
        </span>
        {filtered && (
          <Button
            variant="ghost-muted"
            size="icon-xs"
            aria-label={gt`Clear search and filters`}
            onClick={clear}
          >
            <X />
          </Button>
        )}
        <Button
          size="compact"
          variant={view.grouped ? "secondary" : "ghost-muted"}
          aria-pressed={view.grouped}
          onClick={() => update({ grouped: !view.grouped })}
        >
          {view.grouped ? gt`Grouped by Thread` : gt`Group by Thread`}
        </Button>
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant={view.from || view.to ? "secondary" : "ghost-muted"}
                size="icon-xs"
                title={gt`Filter by saved date`}
                aria-label={gt`Filter by saved date`}
              >
                <ListFilter />
              </Button>
            }
          />
          <PopoverPopup align="end">
            <div className="grid gap-2 text-xs">
              <strong>
                <T>Saved date (UTC)</T>
              </strong>
              <label>
                <T>From</T>
                <Input
                  type="date"
                  value={view.from}
                  onChange={(e) => update({ from: e.target.value })}
                />
              </label>
              <label>
                <T>To</T>
                <Input
                  type="date"
                  value={view.to}
                  onChange={(e) => update({ to: e.target.value })}
                />
              </label>
              <Button
                variant="ghost-muted"
                size="sm"
                onClick={() => update({ from: "", to: "" })}
              >{gt`Clear dates`}</Button>
            </div>
          </PopoverPopup>
        </Popover>
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant="ghost-muted"
                size="icon-xs"
                title={gt`Columns`}
                aria-label={gt`Columns`}
              >
                <Columns3 />
              </Button>
            }
          />
          <PopoverPopup align="end">
            {(["thread", "savedAt"] as const).map((k) => (
              <label key={k} className="flex items-center gap-2 p-1 text-sm">
                <input
                  type="checkbox"
                  checked={!view.hidden[k]}
                  onChange={() =>
                    update({
                      hidden: { ...view.hidden, [k]: !view.hidden[k] },
                      ...(view.sort === k ? { sort: "title", descending: false } : {}),
                    })
                  }
                />
                {columns[k]}
              </label>
            ))}
          </PopoverPopup>
        </Popover>
        {(
          [
            [false, List, gt`Table`],
            [true, LayoutGrid, gt`Cards`],
          ] as const
        ).map(([cards, Icon, label]) => (
          <Button
            key={label}
            size="icon-xs"
            variant={view.cards === cards ? "secondary" : "ghost-muted"}
            title={label}
            aria-label={label}
            aria-pressed={view.cards === cards}
            onClick={() => update({ cards })}
          >
            <Icon />
          </Button>
        ))}
      </div>
      <div
        className={cn(
          "gap-3 border-y border-border/60 bg-muted/25 px-5 py-2 text-xs text-muted-foreground",
          view.cards ? "flex items-center" : "grid",
        )}
        style={view.cards ? undefined : grid}
      >
        {view.cards && <span>{gt`Sort by`}</span>}
        {visible.map((k) => (
          <button
            type="button"
            key={k}
            onClick={() =>
              update({ sort: k, descending: k === view.sort ? !view.descending : k === "savedAt" })
            }
            className="flex cursor-pointer items-center gap-1 hover:text-foreground"
          >
            {columns[k]}
            {view.sort === k &&
              (view.descending ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
          </button>
        ))}
      </div>
      <div ref={scroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
        {!count && (
          <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
            {filtered ? gt`No matching artifacts` : gt`Save an assistant reply to see it here.`}
            {filtered && (
              <Button
                size="sm"
                variant="outline"
                onClick={clear}
              >{gt`Clear search and filters`}</Button>
            )}
          </div>
        )}
        {[...groups]
          .sort(([, a], [, b]) => a[0]!.thread.localeCompare(b[0]!.thread))
          .map(([key, entries]) => {
            const closed = key && view.collapsed[key];
            return (
              <div key={key}>
                {key && (
                  <button
                    type="button"
                    className="mt-3 flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium hover:bg-muted"
                    aria-expanded={!closed}
                    onClick={() =>
                      update({ collapsed: { ...view.collapsed, [key]: !closed } }, false)
                    }
                  >
                    <ChevronRight className={cn("size-3.5", !closed && "rotate-90")} />
                    <span className="truncate">{entries[0]!.thread}</span>
                    <span className="text-xs text-muted-foreground">{entries.length}</span>
                  </button>
                )}
                {!closed && (
                  <div
                    className={
                      view.cards
                        ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3 py-2"
                        : undefined
                    }
                  >
                    {entries.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        data-space-row={item.id}
                        onClick={(e) => {
                          update({ selected: item.id }, false);
                          open(item.id, e.altKey);
                        }}
                        onContextMenu={(e) => menu?.(item.id, e)}
                        onKeyDown={openContextMenuFromKeyboard}
                        aria-current={view.selected === item.id ? "true" : undefined}
                        className={cn(
                          "cursor-pointer text-left text-sm hover:bg-muted aria-[current=true]:bg-primary/10",
                          view.cards
                            ? "flex min-h-28 min-w-0 flex-col gap-1 rounded-xl border border-border p-4"
                            : "grid w-full items-center gap-3 border-b border-border/40 px-2 py-3",
                        )}
                        style={view.cards ? undefined : grid}
                      >
                        <span
                          className={cn(
                            "flex min-w-0 items-start gap-2",
                            view.cards && "mb-auto pb-3 font-medium",
                          )}
                        >
                          <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          <span className={view.cards ? "line-clamp-2 wrap-anywhere" : "truncate"}>
                            {item.title}
                          </span>
                        </span>
                        {!view.hidden.thread && (
                          <span className="max-w-full truncate text-xs text-muted-foreground">
                            {item.thread}
                          </span>
                        )}
                        {!view.hidden.savedAt && (
                          <time
                            dateTime={item.savedAt}
                            className="text-xs text-muted-foreground tabular-nums"
                          >
                            {new Date(item.savedAt).toLocaleDateString(undefined, {
                              timeZone: "UTC",
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </time>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}
