import { useLayoutEffect, useRef, type ReactNode, type KeyboardEvent } from "react";
import { useGT, useMessages } from "gt-react";
import {
  FileDiffIcon,
  FileIcon,
  FolderIcon,
  GlobeIcon,
  MessageSquareIcon,
  PanelsTopLeftIcon,
  PlusIcon,
  TerminalIcon,
  XIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { Tooltip, TooltipTrigger, TooltipPopup } from "../ui/tooltip";
import { Button } from "../ui/button";
import { surfaceTitle, type RightPanelTabsProps } from "../RightPanelTabs";
import type { RightPanelSurface } from "../../rightPanelStore";
export function navigateTabs(e: KeyboardEvent<HTMLDivElement>) {
  if (!(e.target instanceof HTMLElement) || e.target.role !== "tab") return;
  const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const index = tabs.findIndex((t) => t === e.target);
  const next =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? tabs.length - 1
        : e.key === "ArrowRight"
          ? (index + 1) % tabs.length
          : e.key === "ArrowLeft"
            ? (index + tabs.length - 1) % tabs.length
            : null;
  if (next !== null) {
    e.preventDefault();
    tabs[next]?.focus();
    tabs[next]?.click();
  }
}

export function SpaceTab({
  label,
  active,
  resource = false,
  icon,
  select,
  close,
  interactions,
}: {
  label: string;
  active: boolean;
  resource?: boolean;
  icon?: ReactNode;
  select: () => void;
  close?: () => void;
  interactions?: React.HTMLAttributes<HTMLButtonElement>;
}) {
  const gt = useGT();
  const button = useRef<HTMLButtonElement>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reveal the selected tab in the scroll strip after navigation
  useLayoutEffect(() => {
    if (active)
      button.current?.parentElement?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return (
    <div
      className={cn(
        "group/tab relative flex h-8 min-w-0 shrink-0 items-center gap-0.5 rounded-lg text-xs text-muted-foreground",
        !resource && "h-9 rounded-b-none",
        close ? "max-w-48 pr-1" : "max-w-[38%] pr-2",
        active
          ? resource
            ? "bg-accent text-accent-foreground"
            : "bg-background text-foreground ring-1 ring-border font-medium"
          : "hover:bg-accent/55 hover:text-foreground",
      )}
      onAuxClick={(event) => {
        if (event.button === 1 && close) {
          event.preventDefault();
          close();
        }
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={<button type="button" />}
          role="tab"
          ref={button}
          tabIndex={active ? 0 : -1}
          aria-selected={active}
          onClick={select}
          {...interactions}
          className="flex h-full min-w-0 cursor-pointer items-center gap-2 rounded-lg pr-1 pl-2.5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&>svg]:size-3.5 [&>svg]:shrink-0"
        >
          {icon}
          <span className="truncate">{label}</span>
        </TooltipTrigger>
        <TooltipPopup>{label}</TooltipPopup>
      </Tooltip>
      {close ? (
        <button
          type="button"
          aria-label={gt`Close ${{ label }}`}
          onClick={close}
          className={cn(
            "grid size-5 shrink-0 cursor-pointer place-items-center rounded hover:bg-foreground/10 focus-visible:opacity-100",
            !active && "opacity-60 group-hover/tab:opacity-100",
          )}
        >
          <XIcon className="size-3" />
        </button>
      ) : null}
    </div>
  );
}

const toolIcons: Partial<Record<RightPanelSurface["kind"], typeof GlobeIcon>> = {
  preview: GlobeIcon,
  terminal: TerminalIcon,
  file: FileIcon,
  files: FolderIcon,
  diff: FileDiffIcon,
  thread: MessageSquareIcon,
  "linked-thread": MessageSquareIcon,
};

export function SpaceResources(
  props: Pick<
    RightPanelTabsProps,
    "surfaces" | "previewSessions" | "terminalLabelsById" | "onActivate" | "onCloseSurface"
  > & { activeId: string | null; open: boolean; agent: () => void; add: () => void },
) {
  const gt = useGT();
  const messages = useMessages();
  const addLabel = gt`Open a tool for this thread`;
  return (
    <div
      role="tablist"
      aria-label={gt`Thread resources`}
      onKeyDown={navigateTabs}
      className="flex min-w-0 flex-1 items-center gap-1"
    >
      <SpaceTab
        resource
        label={gt`Agent`}
        icon={<MessageSquareIcon />}
        active={!props.open}
        select={props.agent}
      />
      <div className="flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]">
        {props.surfaces.map((surface) => {
          const Icon = toolIcons[surface.kind] ?? PanelsTopLeftIcon;
          return (
            <SpaceTab
              resource
              key={surface.id}
              label={surfaceTitle(
                surface,
                props.previewSessions,
                props.terminalLabelsById,
                messages,
              )}
              icon={<Icon />}
              active={props.open && props.activeId === surface.id}
              select={() => props.onActivate(surface)}
              close={() => props.onCloseSurface(surface)}
            />
          );
        })}
        {props.open && props.activeId === null ? (
          <SpaceTab
            resource
            label={gt`New tab`}
            icon={<PlusIcon />}
            active
            select={props.add}
            close={props.agent}
          />
        ) : null}
      </div>
      <Button
        size="icon-xs"
        variant="ghost-muted"
        aria-label={addLabel}
        title={addLabel}
        onClick={props.add}
      >
        <PlusIcon />
      </Button>
    </div>
  );
}
