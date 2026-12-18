import { useAtomValue } from "@effect/atom-react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { buildPendingUserInputAnswers } from "@t3tools/client-runtime/state/pending-user-input";
import {
  userInputDraftKey,
  type ThreadPendingUserInput,
} from "@t3tools/client-runtime/state/thread-requests";
import { AuthOrchestrationOperateScope, type ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { EyeIcon, MessageCircleQuestionIcon } from "lucide-react";
import { canReply } from "./channelRequest";
import { useRef, useState } from "react";
import { useComposerDraftStore } from "../../composerDraftStore";
import { questionAttachmentDraftId, usePendingUserInputAnswers } from "../../questionAttachments";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { readThreadShell, useThreadStatus, useThreadVisibleTurnItems } from "../../state/entities";
import { useEnvironmentIdentities } from "../../state/environments";
import { liveShellEnvironmentIdsAtom } from "../../state/shell";
import { readEnvironmentScope, useEnvironmentScope } from "../../state/session";
import { environmentThreadDetails, threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { ChildApproval } from "../chat/ChildThreadApprovals";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";

export function ChannelPeek({
  thread,
  open,
}: {
  thread: EnvironmentThreadShell;
  open: () => void;
}) {
  const gt = useGT();
  const [shown, setShown] = useState(false);
  const pendingId = thread.source.pendingRuntimeRequest?.id;
  const claimed = useRef<string | undefined>(undefined);
  const [sent, setSent] = useState<string>();
  const claim = () => {
    if (!pendingId || claimed.current === pendingId) return false;
    claimed.current = pendingId;
    return true;
  };
  const finish = (success: boolean) => {
    if (success) setSent(pendingId);
    else if (claimed.current === pendingId) claimed.current = undefined;
  };
  const action = thread.hasPendingApprovals || thread.hasPendingUserInput;
  const label = gt`Peek at thread`;
  return (
    <Popover open={shown} onOpenChange={setShown}>
      <PopoverTrigger
        render={<Button size="icon-xs" variant="ghost-muted" />}
        aria-label={label}
        title={label}
      >
        {action ? (
          <MessageCircleQuestionIcon className="text-warning" />
        ) : (
          <EyeIcon className="opacity-65" />
        )}
      </PopoverTrigger>
      <PopoverPopup
        data-channel-row={scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))}
        side="left"
        width="lg"
        className="max-w-[90vw]"
      >
        {shown && (
          <Preview
            thread={thread}
            sent={!!sent && sent === pendingId}
            claim={claim}
            finish={finish}
            open={() => {
              setShown(false);
              open();
            }}
          />
        )}
      </PopoverPopup>
    </Popover>
  );
}

function Preview({
  thread,
  open,
  sent,
  claim,
  finish,
}: {
  thread: EnvironmentThreadShell;
  open: () => void;
  sent: boolean;
  claim: () => boolean;
  finish: (success: boolean) => void;
}) {
  const gt = useGT();
  const ref = scopeThreadRef(thread.environmentId, thread.id);
  const machine = useEnvironmentIdentities().find(
    (e) => e.environmentId === ref.environmentId,
  )?.label;
  const live = useThreadStatus(ref) === "live";
  const requests = useAtomValue(environmentThreadDetails.pendingRequestsAtom(ref));
  const latest = useThreadVisibleTurnItems(ref).findLast(
    (v) => v.item.type === "assistant_message",
  )?.item;
  const allowed = useEnvironmentScope(ref.environmentId, AuthOrchestrationOperateScope);
  const pending = thread.source.pendingRuntimeRequest;
  const approval = requests?.approvals.find((a) => a.requestId === pending?.id);
  const input = requests?.userInputs.find((a) => a.requestId === pending?.id);
  const canShow = allowed && live && pending && !pending.userOnly;
  function valid() {
    const shell = readThreadShell(ref);
    return canReply(
      thread,
      shell,
      readEnvironmentScope(ref.environmentId, AuthOrchestrationOperateScope),
      appAtomRegistry.get(liveShellEnvironmentIdsAtom).has(ref.environmentId) &&
        appAtomRegistry.get(environmentThreadDetails.statusAtom(ref)) === "live",
    );
  }
  const excerpt =
    latest?.type === "assistant_message" ? latest.text : thread.source.latestVisibleMessage?.text;
  return (
    <div className="grid gap-3 text-sm">
      <div>
        <div className="text-xs text-muted-foreground">{machine ?? thread.environmentId}</div>
        <strong className="break-words">{thread.title}</strong>
      </div>
      {excerpt && (
        <div className="max-h-36 overflow-auto border-l-2 border-border pl-3 text-xs whitespace-pre-wrap break-words text-muted-foreground">
          {excerpt.slice(0, 1500)}
        </div>
      )}
      {sent ? (
        <p role="status">{gt`Response sent. Waiting for the thread to update.`}</p>
      ) : canShow &&
        approval &&
        approval.requestKind === "command" &&
        pending.kind === "command" &&
        (approval.detail || approval.pushHooks) &&
        approval.responseCapability === "live" ? (
        <ChildApproval
          onResult={finish}
          key={approval.requestId}
          entry={{ thread: ref, title: thread.title, approval }}
          validate={() =>
            valid() &&
            appAtomRegistry
              .get(environmentThreadDetails.pendingRequestsAtom(ref))
              ?.approvals.includes(approval) === true &&
            claim()
          }
        />
      ) : canShow &&
        input &&
        pending.kind === "user_input" &&
        input.questions.length === 1 &&
        input.responseCapability === "live" &&
        !input.responseMode ? (
        <QuickAnswer
          finish={finish}
          key={input.requestId}
          target={ref}
          input={input}
          valid={() =>
            valid() &&
            appAtomRegistry
              .get(environmentThreadDetails.pendingRequestsAtom(ref))
              ?.userInputs.includes(input) === true &&
            claim()
          }
        />
      ) : pending ? (
        <p className="text-xs text-muted-foreground">{gt`Open the thread to review this request.`}</p>
      ) : !excerpt ? (
        <p>{gt`No preview available.`}</p>
      ) : null}
      <Button variant="outline" size="sm" onClick={open}>{gt`Open thread`}</Button>
    </div>
  );
}

function QuickAnswer({
  target,
  input,
  valid,
  finish,
}: {
  target: ScopedThreadRef;
  input: ThreadPendingUserInput;
  valid: () => boolean;
  finish: (success: boolean) => void;
}) {
  const gt = useGT();
  const respond = useOrchestrationCommand(threadEnvironment.respondToUserInput, {
    reportFailure: false,
  });
  const { environmentId, threadId } = target;
  const { requestId } = input;
  const question = input.questions[0]!;
  const key = userInputDraftKey(environmentId, threadId, requestId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string>();
  const simple =
    !question.multiSelect &&
    question.options.length > 0 &&
    new Set(question.options.map((o) => o.value ?? o.label)).size === question.options.length &&
    !question.options.some((o) => o.preview) &&
    question.initialAnswer === undefined;
  const send = async () => {
    if (selected === undefined || busy) return;
    const answers = buildPendingUserInputAnswers(input.questions, {
      [question.id]: { selectedOptionValues: [selected] },
    });
    const draft = useComposerDraftStore
      .getState()
      .getComposerDraft(questionAttachmentDraftId(environmentId, threadId, requestId, question.id));
    if (
      !answers ||
      usePendingUserInputAnswers.getState()[key] ||
      draft?.files.length ||
      draft?.images.length ||
      draft?.prompt ||
      !valid()
    ) {
      setError(gt`The request or draft changed. Open the thread to continue.`);
      return;
    }
    setBusy(true);
    setError("");
    const result = await respond({ environmentId, input: { threadId, requestId, answers } });
    if (result._tag === "Failure") {
      setBusy(false);
      setError(gt`Could not send. Check the source thread.`);
    }
    finish(result._tag === "Success");
  };
  return (
    <div className="grid gap-2">
      <p className="font-medium">{question.question}</p>
      {simple ? (
        <>
          {question.options.map((option) => {
            const value = option.value ?? option.label;
            return (
              <button
                type="button"
                key={value}
                disabled={busy}
                aria-pressed={selected === value}
                onClick={() => setSelected(value)}
                className="rounded-lg border border-border p-2 text-left text-xs hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10"
              >
                <strong>{option.label}</strong>
                <span className="block text-muted-foreground">{option.description}</span>
              </button>
            );
          })}
          <Button size="sm" disabled={busy || selected === undefined} onClick={() => void send()}>
            {busy ? gt`Sending…` : gt`Send answer`}
          </Button>
        </>
      ) : (
        <p className="text-xs">{gt`Open the thread for all answer options.`}</p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
