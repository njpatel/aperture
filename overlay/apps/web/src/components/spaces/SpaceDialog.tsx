import { useRightPanelStore } from "../../rightPanelStore";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  threadRuntimeCanArchive,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import {
  squashAtomCommandFailure,
  isAtomCommandOutcomeUnknown,
} from "@t3tools/client-runtime/state/runtime";
import type { ModelSelection } from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { HashIcon } from "lucide-react";
import { useState } from "react";
import { useComposerDraftStore } from "../../composerDraftStore";
import { useScratchProject } from "../../hooks/useScratchProject";
import { useThreadRouteRef } from "../../hooks/useThreadRouteTarget";
import { newMessageId, newThreadId, randomUUID } from "../../lib/utils";
import {
  readThreadShell,
  useProjects,
  useServerConfigs,
  waitForThreadShell,
} from "../../state/entities";
import {
  useEnvironmentIdentities,
  useEnvironmentProviders,
  usePrimaryEnvironmentId,
} from "../../state/environments";
import { threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { buildThreadRouteParams } from "../../threadRoutes";
import { DialogWindow } from "../DialogWindow";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogPanel,
  DialogFooter,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { isCoordinator, saveSpace, spaceBrief, useSpaces, useSpaceUI, type Space } from "./spaces";

export function SpaceDialogHost() {
  const request = useSpaceUI((s) => s.dialog);
  if (!request) return null;
  const close = () => {
    if (useSpaceUI.getState().dialog === request) useSpaceUI.setState({ dialog: null });
  };
  return (
    <DialogWindow key={request.id} onWindowClosed={close}>
      <SpaceDialog thread={request.thread} close={close} />
    </DialogWindow>
  );
}
const selectClass =
  "h-9 w-full min-w-0 truncate rounded-lg border border-input bg-background px-2 text-sm font-normal text-foreground outline-none focus-visible:ring-inset focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-65";
const field = "flex min-w-0 flex-col gap-1.5 text-sm font-medium";
const modelKey = (m: ModelSelection) => JSON.stringify([m.instanceId, m.model]);

function SpaceDialog({
  thread,
  close,
}: {
  thread: EnvironmentThreadShell | null;
  close: () => void;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const spaces = useSpaces();
  const existing = spaces.find((s) => s.groupId === thread?.group?.id);
  const route = useThreadRouteRef();
  const current = route ? readThreadShell(route) : null;
  const primary = usePrimaryEnvironmentId();
  const machines = useEnvironmentIdentities();
  const configs = useServerConfigs();
  const providers = useEnvironmentProviders();
  const projects = useProjects();
  const { openScratchProject, scratchWorkspaceRootFor } = useScratchProject();
  const setGroup = useOrchestrationCommand(threadEnvironment.setGroup, { reportFailure: false });
  const start = useOrchestrationCommand(threadEnvironment.startTurn, { reportFailure: false });
  const [env, setEnv] = useState(
    thread?.environmentId ?? current?.environmentId ?? primary ?? machines[0]?.environmentId,
  );
  const [projectId, setProjectId] = useState<string>(thread?.projectId ?? current?.projectId ?? "");
  const [name, setName] = useState(
    (existing?.name ?? thread?.group?.name ?? thread?.title ?? "").slice(0, 80),
  );
  const [goal, setGoal] = useState(existing?.goal ?? "");
  const [instructions, setInstructions] = useState(existing?.instructions ?? "");
  const [choice, setChoice] = useState("");
  const [workerKey, setWorkerKey] = useState(existing?.worker ? modelKey(existing.worker) : "");
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");
  const [id] = useState(() => thread?.id ?? newThreadId());
  const [groupId] = useState(() => thread?.group?.id ?? randomUUID());
  const config = env ? configs.get(env) : undefined;
  const available = projects.filter(
    (p) => p.environmentId === env && !p.isScratch && (!p.archivedAt || p.id === thread?.projectId),
  );
  const project = available.find((p) => p.id === projectId);
  const scratch = env && scratchWorkspaceRootFor(env) !== null;
  const preferred =
    existing?.model ??
    thread?.modelSelection ??
    (config
      ? resolveProjectSettings(config.settings, project?.id ?? null, project).settings
          .defaultModelSelection
      : null);
  const choices = (env ? (providers.get(env) ?? []) : [])
    .filter((p) => p.enabled && p.status !== "disabled" && p.status !== "error")
    .flatMap((p) =>
      p.models.map((m) => {
        const value = { instanceId: p.instanceId, model: m.slug };
        return {
          key: modelKey(value),
          value,
          label: (p.displayName ?? p.driver) + " · " + m.name,
          default: m.isDefault,
        };
      }),
    );
  const selected =
    choice ||
    (preferred && (thread || choices.some((c) => c.key === modelKey(preferred)))
      ? modelKey(preferred)
      : (choices.find((c) => c.default) ?? choices[0])?.key);
  const chosen = choices.find((c) => c.key === selected);
  const model = chosen && preferred && modelKey(preferred) === selected ? preferred : chosen?.value;
  const worker = workerKey ? choices.find((c) => c.key === workerKey)?.value : null;
  const unavailable = !config
    ? gt`Connect to this environment to continue.`
    : !config.settings.threadGroupsEnabled
      ? gt`Turn on Thread groups under Settings → Labs for this environment.`
      : existing && thread && !isCoordinator(existing, thread)
        ? gt`This channel already has a coordinator.`
        : !model || worker === undefined
          ? gt`Choose an available model on this machine.`
          : !thread && !project && !scratch
            ? gt`Choose a project to continue.`
            : "";
  async function submit() {
    if (
      !env ||
      !config ||
      busy ||
      unavailable ||
      !model ||
      worker === undefined ||
      !name.trim().replace(/^#+\s*/, "") ||
      !goal.trim()
    )
      return;
    setBusy(true);
    setError("");
    const coordinator = scopeThreadRef(env, id);
    const space: Space = {
      coordinator,
      groupId,
      name: existing?.name === name.trim() ? existing.name : name.trim().replace(/^#+/, "").trim(),
      goal: goal.trim(),
      instructions: instructions.trim(),
      model,
      worker,
    };
    const kind = ending ? "ended" : existing ? "updated" : thread ? "promoted" : "created";
    try {
      const live = thread ? readThreadShell(coordinator) : null;
      if (
        thread &&
        (!live || live.group?.id !== thread.group?.id || !threadRuntimeCanArchive(live.runtime))
      )
        throw new Error(gt`Wait for this thread to finish, then reopen Channel settings.`);
      const projectRef = live?.projectId ?? project?.id ?? (await openScratchProject(env))?.id;
      if (!projectRef) return;
      const runtimeMode =
        live?.runtimeMode ??
        resolveProjectSettings(config.settings, project?.id ?? null, project).settings
          .defaultRuntimeMode;
      const createdAt = new Date().toISOString();
      const group = { id: groupId, name: space.name };
      if (live && !live.group) {
        const joined = await setGroup({
          environmentId: env,
          input: { threadId: id, group, expectedGroup: null },
        });
        if (joined._tag === "Failure") throw squashAtomCommandFailure(joined);
      }
      const messageId = newMessageId();
      const result = await start({
        environmentId: env,
        input: {
          threadId: id,
          createdAt,
          runtimeMode,
          interactionMode: "default",
          modelSelection: model,
          message: {
            role: "user",
            messageId,
            text: spaceBrief(space, kind),
            attachments: [],
          },
          ...(live
            ? { dispatchMode: "start" as const }
            : {
                bootstrap: {
                  createThread: {
                    projectId: projectRef,
                    title: space.name,
                    group,
                    createdAt,
                    modelSelection: model,
                    runtimeMode,
                    interactionMode: "default" as const,
                    branch: null,
                    worktreePath: null,
                  },
                },
              }),
        },
      });
      if (result._tag === "Failure") {
        if (live && !live.group && !isAtomCommandOutcomeUnknown(result)) {
          await setGroup({
            environmentId: env,
            input: { threadId: id, group: null, expectedGroup: group },
          });
        }
        throw squashAtomCommandFailure(result);
      }
      saveSpace({
        ...space,
        ...(existing?.briefId ? { briefId: existing.briefId } : {}),
        pending: { id: messageId, ending },
      });
      useComposerDraftStore
        .getState()
        .setModelSelection(coordinator, model, { explicit: true, replaceOptions: true });
      useRightPanelStore.getState().close(coordinator);
      close();
      if (!live) await waitForThreadShell(coordinator);
      await navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(coordinator),
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : gt`Could not update this channel. Check the thread before retrying.`,
      );
    } finally {
      setBusy(false);
    }
  }
  const options = choices.map((c) => (
    <option key={c.key} value={c.key}>
      {c.label}
    </option>
  ));
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogPopup className="sm:max-w-lg">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              <span className="flex items-center gap-2">
                <HashIcon className="size-4 text-primary" />
                {ending
                  ? gt`End coordination?`
                  : existing
                    ? gt`Channel settings`
                    : thread
                      ? gt`Turn into channel`
                      : gt`New channel`}
              </span>
            </DialogTitle>
            <DialogDescription>
              {ending
                ? gt`Ending the channel leaves all its conversations in a regular group. Running workers continue.`
                : existing
                  ? gt`Changes apply to future work. Existing workers keep their models.`
                  : thread
                    ? gt`This thread will coordinate the channel and keep its history.`
                    : gt`Describe the goal. Your coordinator will suggest where to start and wait for you.`}
            </DialogDescription>
          </DialogHeader>
          <DialogPanel>
            {!ending ? (
              <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
                <label className={field}>
                  <T>Name</T>
                  <Input
                    autoFocus
                    required
                    maxLength={80}
                    value={name}
                    placeholder={gt`faster-startup`}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <span className="text-xs font-normal text-muted-foreground">
                    <T>Use # to reference this channel or @ to find its coordinator.</T>
                  </span>
                </label>
                <label className={field}>
                  <T>Goal</T>
                  <Textarea
                    required
                    rows={3}
                    maxLength={4000}
                    placeholder={gt`What should change, and why?`}
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={field}>
                    <T>Environment</T>
                    <select
                      className={selectClass}
                      disabled={!!thread}
                      value={env ?? ""}
                      onChange={(e) => {
                        setEnv(
                          machines.find((m) => m.environmentId === e.target.value)?.environmentId,
                        );
                        setProjectId("");
                        setChoice("");
                        setWorkerKey("");
                      }}
                    >
                      {machines.map((m) => (
                        <option key={m.environmentId} value={m.environmentId}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={field}>
                    <T>Project</T>
                    <select
                      className={selectClass}
                      disabled={!!thread}
                      value={project?.id ?? ""}
                      onChange={(e) => {
                        setProjectId(e.target.value);
                        setChoice("");
                      }}
                    >
                      <option value="">
                        {scratch || thread ? gt`No project` : gt`Choose project`}
                      </option>
                      {available.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={field}>
                    <T>Coordinator model</T>
                    <select
                      className={selectClass}
                      value={model ? selected : ""}
                      onChange={(e) => setChoice(e.target.value)}
                    >
                      {!model ? <option disabled value="">{gt`Choose model`}</option> : null}
                      {options}
                    </select>
                  </label>
                  <label className={field}>
                    <T>Default thread model</T>
                    <select
                      className={selectClass}
                      value={worker === undefined ? "unavailable" : workerKey}
                      onChange={(e) => setWorkerKey(e.target.value)}
                    >
                      {worker === undefined ? (
                        <option disabled value="unavailable">{gt`Choose model`}</option>
                      ) : null}
                      <option value="">{gt`Same as coordinator`}</option>
                      {options}
                    </select>
                  </label>
                </div>
                <label className={field}>
                  <T>Additional instructions</T>
                  <Textarea
                    rows={2}
                    maxLength={4000}
                    value={instructions}
                    placeholder={gt`Optional preferences for planning and reporting`}
                    onChange={(e) => setInstructions(e.target.value)}
                  />
                </label>
                <span className="text-xs text-muted-foreground">
                  <T>
                    Aperture saves these settings in the coordinator conversation. Other Aperture
                    clients connected to this environment can read them.
                  </T>
                </span>
              </fieldset>
            ) : null}
            {error || unavailable ? (
              <p role="alert" className="text-sm text-destructive">
                {error || unavailable}
              </p>
            ) : null}
          </DialogPanel>
          <DialogFooter>
            {existing && !ending ? (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto"
                disabled={busy}
                onClick={() => setEnding(true)}
              >
                <T>End channel…</T>
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => (ending ? setEnding(false) : close())}
            >
              <T>Cancel</T>
            </Button>
            <Button
              type="submit"
              disabled={busy || !!unavailable || !name.trim().replace(/^#+\s*/, "") || !goal.trim()}
            >
              {busy
                ? gt`Saving…`
                : ending
                  ? gt`End channel`
                  : existing
                    ? gt`Save changes`
                    : thread
                      ? gt`Turn into channel`
                      : gt`Create channel`}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
