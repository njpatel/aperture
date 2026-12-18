import { openContextMenuFromKeyboard } from "../../contextMenuSource";
import { use } from "react";
import type { ScopedThreadRef, TurnItemId } from "@t3tools/contracts";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { hasThreadLinks, threadLinkRefs } from "@t3tools/shared/threadLinks";
import { useGT } from "gt-react";
import { ArrowUpRightIcon, BookmarkIcon, BookmarkCheckIcon } from "lucide-react";
import { SpaceContext, artifactKey } from "./SpaceContext";
import { ThreadMark } from "./SpaceMark";
import { Button } from "../ui/button";

export function WorkerCard({
  icon,
  title,
  label,
  detail,
  open,
  menu,
}: {
  icon: React.ReactNode;
  title: string;
  label: string;
  detail: string;
  open: () => void;
  menu?: (event: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={open}
      onContextMenu={menu}
      onKeyDown={menu ? openContextMenuFromKeyboard : undefined}
      className="group/card flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-border/80 bg-card/40 px-3 py-2.5 text-left hover:border-foreground/20 hover:bg-accent/50"
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{detail}</span>
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <ArrowUpRightIcon className="size-3.5 shrink-0 text-muted-foreground group-hover/card:text-foreground" />
    </button>
  );
}

export function SpaceCards({ source, text }: { source: ScopedThreadRef; text: string }) {
  const space = use(SpaceContext);
  const gt = useGT();
  if (!space || space.coordinatorKey !== scopedThreadKey(source) || !hasThreadLinks(text))
    return null;
  const keys = threadLinkRefs(text, source.environmentId)
    .map(scopedThreadKey)
    .filter((k) => k !== space.coordinatorKey && space.workers.has(k));
  if (!keys.length) return null;
  const all = [...new Set(keys)];
  const routine = all.filter((key) =>
    ["working", "waiting", "scheduled", "idle", "older"].includes(space.workers.get(key)!.status),
  );
  const card = (key: string) => {
    const { thread, label, detail } = space.workers.get(key)!;
    return (
      <WorkerCard
        key={key}
        title={thread.title}
        icon={<ThreadMark thread={thread} />}
        label={label}
        detail={detail}
        open={() => space.open(key)}
        menu={(event) => space.menu(key, event)}
      />
    );
  };
  const count = routine.length;
  return (
    <div className="mt-2 grid gap-1.5">
      {count < 2 ? (
        all.map(card)
      ) : (
        <>
          {all.filter((k) => !routine.includes(k)).map(card)}
          <details>
            <summary className="cursor-pointer py-1 text-xs text-muted-foreground">{gt`${{ count }} thread updates`}</summary>
            <div className="grid gap-1.5">{routine.map(card)}</div>
          </details>
        </>
      )}
    </div>
  );
}

export function SaveArtifact({
  source,
  itemId,
  text,
}: {
  source: ScopedThreadRef;
  itemId: TurnItemId;
  text: string;
}) {
  const space = use(SpaceContext);
  const gt = useGT();
  if (!space || scopedThreadKey(source) !== space.currentKey || !text.trim()) return null;
  const key = artifactKey({ source, itemId });
  const saved = space.artifacts.some((a) => artifactKey(a) === key);
  const title =
    text
      .trim()
      .split("\n", 1)[0]!
      .replace(/^[#>* -]+/, "")
      .replaceAll("**", "")
      .trim()
      .slice(0, 96) || gt`Untitled artifact`;
  const label = saved ? gt`Open pinned reply` : gt`Pin to channel on this device`;
  return (
    <Button
      variant="ghost-muted"
      size="icon-xs"
      aria-label={label}
      onContextMenu={saved ? (e) => space.menu(key, e) : undefined}
      onKeyDown={saved ? openContextMenuFromKeyboard : undefined}
      title={label}
      onClick={() =>
        saved
          ? space.open(key)
          : space.save({ source, itemId, title, savedAt: new Date().toISOString() })
      }
    >
      {saved ? <BookmarkCheckIcon /> : <BookmarkIcon />}
    </Button>
  );
}
