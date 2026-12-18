import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  hasUnseenCompletion,
  resolveThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";
import { MessageSquareIcon } from "lucide-react";
import { cn } from "../../lib/utils";
export function ThreadMark({ thread }: { thread: EnvironmentThreadShell }) {
  const status = resolveThreadListStatus(thread);
  return (
    <SpaceMark
      attention={
        ["approval", "input", "request", "failed", "limited"].includes(status ?? "") ||
        thread.hasActionableProposedPlan
      }
      working={status === "working" || status === "preparing"}
      unread={hasUnseenCompletion(thread)}
    />
  );
}
export function SpaceMark({
  attention = false,
  working = false,
  unread = false,
}: {
  attention?: boolean;
  working?: boolean;
  unread?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid size-4 shrink-0 place-items-center",
        attention ? "text-warning" : working ? "text-success" : "text-muted-foreground",
      )}
    >
      <MessageSquareIcon className="size-4 fill-transparent" strokeWidth={1.6} />
      {working ? (
        <span className="absolute -translate-y-px size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
      ) : null}
      {unread ? (
        <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-info" />
      ) : null}
    </span>
  );
}
