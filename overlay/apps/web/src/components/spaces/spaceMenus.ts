import type { ContextMenuSource, ScopedThreadRef } from "@t3tools/contracts";
import type { MouseEvent } from "react";
import { contextMenuSourceOf } from "../../contextMenuSource";
import { readLocalApi } from "../../localApi";

export type SpaceAction = {
  label: string;
  run: () => void;
  disabled?: boolean;
  separatorBefore?: boolean;
};
export type SpaceMenu = {
  actions: SpaceAction[];
  rename: (commit: (title: string) => void) => void;
  groupId: string;
};
type ThreadMenu = (
  ref: ScopedThreadRef,
  position: { x: number; y: number },
  source: ContextMenuSource,
  options: SpaceMenu,
) => void;
let threadMenu: ThreadMenu | undefined;
export function registerThreadMenu(show: ThreadMenu) {
  threadMenu = show;
  return () => {
    if (threadMenu === show) threadMenu = undefined;
  };
}
export function actionItems(actions: readonly SpaceAction[]) {
  return actions.map(({ label, disabled, separatorBefore }, index) => ({
    id: `n3-action-${index}` as const,
    label,
    disabled: !!disabled,
    separatorBefore: !!separatorBefore,
  }));
}
export function showSpaceMenu(
  event: MouseEvent,
  actions: SpaceAction[],
  worker?: { ref: ScopedThreadRef; options: SpaceMenu },
) {
  event.preventDefault();
  event.stopPropagation();
  const position = { x: event.clientX, y: event.clientY };
  const source = contextMenuSourceOf(event);
  if (worker && threadMenu) {
    threadMenu(worker.ref, position, source, worker.options);
    return;
  }
  const api = readLocalApi();
  if (!api) return;
  const items = actionItems(actions);
  void api.contextMenu.show(items, position, source).then((id) => {
    const action = actions[items.findIndex((item) => item.id === id)];
    if (action && !action.disabled) action.run();
  });
}
