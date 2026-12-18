import { channelLabel } from "../spaces/channelLabel";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { useGT } from "gt-react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  LoaderCircle,
  GitBranch,
  Laptop,
  Monitor,
  PanelLeft,
  PanelBottom,
  Search,
  Terminal,
  X,
} from "lucide-react";
import { PortalContainerContext } from "../ui/portal-container";
import { useState, type ReactNode } from "react";
import { isElectron } from "~/env";
import { useMediaQuery } from "~/hooks/useMediaQuery";
import { cn, isMacPlatform, randomUUID } from "~/lib/utils";
import { ProjectMonogram } from "../ProjectMonogram";
import { ComposerSurface } from "../chat/ComposerSurface";
import { paneFrame, usePanePreference } from "../chat/workspacePanes";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { DemoSpace, useDemoSpace } from "./DemoSpace";
import {
  coordinator,
  workers,
  demoCopy,
  demoThreads,
  featured,
  type DemoProject,
  type DemoThread,
} from "./demoThreads";

const projects = Array.from(new Set(demoThreads.map((t) => t.project)));
const mac = isElectron && isMacPlatform(navigator.platform);

function ProjectIcon({ project }: { project: DemoProject }) {
  return <ProjectMonogram text={project.icon} color={project.color} />;
}

function Sidebar({
  active,
  select,
  openSpace,
  needsAnswer,
}: {
  active: DemoThread | null;
  openSpace: () => void;
  needsAnswer: boolean;
  select: (thread: DemoThread) => void;
}) {
  const gt = useGT();
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<DemoProject[]>([]);
  const query = search.trim().toLowerCase();
  const matchesSpace = [coordinator, ...workers].some((t) =>
    (t === coordinator ? channelLabel(t.subject) : t.subject).toLowerCase().includes(query),
  );
  const matches = demoThreads.filter((t) =>
    [
      t.project.name,
      t.project.machine,
      t.subject,
      t.question,
      t.answer,
      t.branch,
      t.followUp?.question ?? "",
      t.followUp?.answer ?? "",
    ].some((value) => value.toLowerCase().includes(query)),
  );
  return (
    <aside
      data-slot="sidebar"
      data-app-sidebar=""
      className="flex h-full w-full shrink-0 flex-col text-sidebar-foreground md:w-72"
    >
      <div
        className={cn(
          "drag-region flex h-13 shrink-0 items-center gap-2 px-5 text-sm font-semibold",
          mac && "pl-24",
        )}
      >
        <img src="/aperture.svg" className="size-5" alt="" />
        <span className="text-foreground">{gt`Aperture`}</span>
        <span className="rounded-md bg-sidebar-row-hover px-1.5 py-0.5 text-xs font-medium text-sidebar-muted-foreground">{gt`Demo`}</span>
      </div>
      <div className="mx-3 mb-2 flex items-center gap-1 rounded-lg bg-sidebar-control-surface px-2 text-sidebar-muted-foreground focus-within:ring-1 focus-within:ring-inset focus-within:ring-ring">
        <Search className="size-4" />
        <div className="min-w-0 flex-1">
          <Input
            unstyled
            nativeInput
            type="search"
            placeholder={gt`Search`}
            aria-label={gt`Search`}
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {search && (
          <Button
            size="icon-xs"
            variant="ghost-muted"
            aria-label={gt`Clear search`}
            onClick={() => setSearch("")}
          >
            <X />
          </Button>
        )}
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {matchesSpace && (
          <button
            type="button"
            onClick={openSpace}
            aria-current={!active ? "page" : undefined}
            className="mb-2 flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-sidebar-row-hover aria-[current=page]:bg-sidebar-row-active"
          >
            {channelLabel(coordinator.subject)}
            {needsAnswer ? (
              <span
                aria-label={gt`Threads needing your attention`}
                className="ml-auto rounded-full bg-warning/15 px-1.5 text-xs text-warning"
              >
                1
              </span>
            ) : (
              <span className="ml-auto text-xs text-muted-foreground">{workers.length}</span>
            )}
          </button>
        )}
        {!matches.length && !matchesSpace && (
          <p className="p-3 text-sm text-muted-foreground">{gt`No matching threads`}</p>
        )}
        {projects.map((project) => {
          const rows = matches.filter((t) => t.project === project);
          if (!rows.length) return null;
          const expanded = !!query || !collapsed.includes(project);
          const Machine = project.machine === "This Mac" ? Laptop : Monitor;
          return (
            <section key={project.name} className="mb-3">
              <button
                type="button"
                className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-sidebar-row-hover disabled:cursor-default"
                aria-expanded={expanded}
                disabled={!!query}
                onClick={() =>
                  setCollapsed(
                    expanded ? [...collapsed, project] : collapsed.filter((p) => p !== project),
                  )
                }
              >
                {expanded ? (
                  <ChevronDown className="size-3" />
                ) : (
                  <ChevronRight className="size-3" />
                )}
                <ProjectIcon project={project} />
                {project.name}
                <span className="ml-auto flex items-center gap-1 text-xs font-normal text-sidebar-muted-foreground">
                  <Machine className="size-3.5" />
                  {project.machine}
                </span>
              </button>
              {expanded && (
                <ul>
                  {rows.map((t) => (
                    <li key={t.subject} data-thread-item={t.subject} className="py-px">
                      <button
                        type="button"
                        data-sidebar-row={t.subject}
                        aria-current={active === t ? "page" : undefined}
                        onClick={() => select(t)}
                        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg pr-2.5 pl-7 text-left text-sm hover:bg-sidebar-row-hover aria-[current=page]:bg-sidebar-row-active"
                      >
                        <span className="flex-1 truncate">{t.subject}</span>
                        {t.pr ? (
                          <span className="flex items-center gap-1 text-xs text-success/80">
                            <PullRequestGlyph.pullRequest className="size-3.5" />
                            {t.pr}
                          </span>
                        ) : (
                          <span className="text-xs text-sidebar-muted-foreground">{t.age}</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}

function Benchmarks() {
  return (
    <table className="w-full text-left text-sm tabular-nums">
      <thead>
        <tr className="border-b border-border text-muted-foreground">
          <th className="py-2 font-medium">{demoCopy.metric}</th>
          <th className="text-right font-medium">{demoCopy.before}</th>
          <th className="text-right font-medium">{demoCopy.after}</th>
        </tr>
      </thead>
      <tbody>
        {[
          ["Time to settle", "1.42 s", "410 ms"],
          ["Tiles per zoom", "84", "26"],
          ["Transferred", "3.8 MB", "1.2 MB"],
        ].map(([label, before, after]) => (
          <tr key={label} className="border-b border-border/70">
            <td className="py-2">{label}</td>
            <td className="text-right text-muted-foreground">{before}</td>
            <td className="text-right text-success/80">{after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Question({ text }: { text: string }) {
  return (
    <div
      data-user-message-bubble=""
      className="ml-auto w-fit max-w-[88%] rounded-2xl bg-message px-4 py-3 text-sm leading-relaxed wrap-anywhere text-message-foreground"
    >
      {text}
    </div>
  );
}

interface Note {
  id: string;
  text: string;
}
function Conversation({
  pack,
  thread,
  notes,
  children,
}: {
  pack: number | null;
  children?: ReactNode;
  thread: DemoThread;
  notes: readonly Note[];
}) {
  const gt = useGT();
  const worker = workers.find((t) => t === thread);
  return (
    <div
      className="messages-timeline-scroll scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto px-5 sm:px-10"
      data-workspace-area="conversation"
    >
      <div className="mx-auto flex max-w-(--chat-content-max-width) flex-col gap-4 py-5 text-sm leading-relaxed text-foreground/90">
        <Question text={thread.question} />
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {worker?.phase === "working" || (worker?.phase === "attention" && pack) ? (
            <LoaderCircle className="size-3.5 text-info motion-safe:animate-spin" />
          ) : worker?.phase === "attention" ? (
            <CircleHelp className="size-3.5 text-primary" />
          ) : (
            <CircleCheck className="size-3.5 text-success/80" />
          )}
          {thread === coordinator
            ? gt`Checked eight threads`
            : worker?.phase === "attention" && pack
              ? gt`Preparing ${{ size: pack }} MB pack`
              : (worker?.excerpt ?? (thread === featured ? demoCopy.mapStatus : demoCopy.status))}
        </div>
        <p>{thread.answer}</p>
        {thread === featured && <Benchmarks />}
        {thread.followUp && (
          <>
            <Question text={thread.followUp.question} />
            <p>{thread.followUp.answer}</p>
          </>
        )}
        {children}
        {thread.pr && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <PullRequestGlyph.pullRequest className="size-3.5 text-success/80" /> #{thread.pr}{" "}
            <span>·</span> <code>{thread.branch}</code>
          </div>
        )}
        {notes.map((note, index) => (
          <div
            key={note.id}
            className="flex flex-col"
            ref={index === notes.length - 1 ? scrollToNote : undefined}
          >
            <Question text={note.text} />
          </div>
        ))}
      </div>
    </div>
  );
}

function scrollToNote(node: HTMLDivElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}

function showDialog(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  dialog.focus();
  return () => dialog.close();
}

export default function DemoWorkspace({
  onExit,
  startInSpace = false,
}: {
  startInSpace?: boolean;
  onExit: () => void;
}) {
  const gt = useGT();
  const [inset] = usePanePreference();
  const compact = useMediaQuery("max-md");
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const [sidebar, setSidebar] = useState<boolean>();
  const showSidebar = sidebar ?? !compact;
  const [terminal, setTerminal] = useState(false);
  const [regular, setThread] = useState(featured);
  const [inSpace, setInSpace] = useState(startInSpace);
  const space = useDemoSpace();
  const thread = inSpace ? space.current : regular;
  const [notes, setNotes] = useState<Record<string, Note[]>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const { project, subject: title, branch } = thread;
  const draft = drafts[title] ?? "";
  const updateDraft = (value: string) => setDrafts({ ...drafts, [title]: value });
  const chat = (summary?: ReactNode) => (
    <>
      {" "}
      <Conversation key={title} pack={space.pack} thread={thread} notes={notes[title] ?? []}>
        {summary}
      </Conversation>
      {inSpace && space.isArchived(thread) ? (
        <div className="flex justify-center border-t border-border py-4">
          <Button onClick={space.restore}>{gt`Unarchive to continue`}</Button>
        </div>
      ) : (
        <form
          autoComplete="off"
          className="px-4 pt-2 pb-4 sm:px-10"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            setNotes({
              ...notes,
              [title]: [...(notes[title] ?? []), { id: randomUUID(), text: draft.trim() }],
            });
            updateDraft("");
          }}
        >
          <ComposerSurface.Shell>
            <ComposerSurface.Host>
              <div className="relative z-10 p-3 text-sm">
                <Input
                  nativeInput
                  unstyled
                  placeholder={gt`Add a demo message…`}
                  aria-label={gt`Demo message`}
                  value={draft}
                  onChange={(e) => updateDraft(e.target.value)}
                />
                <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <GitBranch className="size-3.5" />
                  <span className="mr-auto truncate">{branch}</span>
                  <span className="shrink-0">{gt`Local demo`}</span>
                  <Button
                    type="submit"
                    size="icon-sm-pill"
                    disabled={!draft.trim()}
                    aria-label={gt`Send message`}
                  >
                    <ArrowUp />
                  </Button>
                </div>
              </div>
            </ComposerSurface.Host>
          </ComposerSurface.Shell>
        </form>
      )}
    </>
  );
  return (
    <dialog
      ref={showDialog}
      id="demo-workspace"
      aria-label={gt`Demo mode`}
      onCancel={(e) => e.preventDefault()}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-sidebar p-0 text-foreground backdrop:bg-sidebar"
    >
      <div ref={setPortal} />
      <PortalContainerContext value={portal ?? undefined}>
        <div className="flex h-full w-full">
          {showSidebar && (
            <div className="flex w-full flex-col md:w-auto">
              <div className="min-h-0 flex-1">
                <Sidebar
                  active={inSpace ? null : regular}
                  needsAnswer={!space.pack}
                  openSpace={() => {
                    if (inSpace) space.select(coordinator);
                    setInSpace(true);
                    if (compact) setSidebar(false);
                  }}
                  select={(next) => {
                    setInSpace(false);
                    setThread(next);
                    if (compact) setSidebar(false);
                  }}
                />
              </div>
              {compact && (
                <div className="flex justify-between p-3">
                  <Button variant="ghost" onClick={() => setSidebar(false)}>{gt`Back`}</Button>
                  <Button variant="outline" onClick={onExit}>{gt`Exit demo`}</Button>
                </div>
              )}
            </div>
          )}
          {inSpace ? (
            <DemoSpace
              space={space}
              chat={chat}
              onExit={onExit}
              sidebar={showSidebar}
              toggleSidebar={() => setSidebar(!showSidebar)}
              mac={mac}
            />
          ) : (
            <main
              data-inset-workspace={inset ? "" : undefined}
              className={cn(
                "flex min-w-0 flex-1",
                inset && "p-2",
                inset && showSidebar && "pl-0",
                showSidebar && compact && "hidden",
              )}
            >
              <div data-chat-column="" className="flex min-w-0 flex-1 flex-col">
                <div
                  className={cn(
                    "relative flex min-h-0 flex-1 flex-col overflow-clip bg-background",
                    inset && paneFrame,
                  )}
                >
                  <header
                    data-chat-header=""
                    className={cn(
                      "drag-region flex h-12 shrink-0 items-center gap-2 px-3 text-sm wco:pr-36",
                      mac && !showSidebar && "pl-24",
                    )}
                  >
                    <Button
                      size="icon-sm"
                      variant="ghost-muted"
                      aria-label={gt`Toggle sidebar`}
                      aria-pressed={showSidebar}
                      onClick={() => setSidebar(!showSidebar)}
                    >
                      <PanelLeft />
                    </Button>
                    <span className="hidden items-center gap-2 text-muted-foreground sm:flex">
                      <ProjectIcon project={project} />
                      {project.name}
                      <span className="px-1">/</span>
                    </span>
                    <h1 className="mr-auto truncate font-medium">{title}</h1>
                    <Button
                      size="icon-sm"
                      variant="ghost-muted"
                      aria-pressed={terminal}
                      aria-label={gt`Toggle terminal`}
                      title={gt`Toggle terminal`}
                      onClick={() => setTerminal(!terminal)}
                    >
                      <PanelBottom />
                    </Button>
                    <Button
                      size="compact"
                      variant="ghost-muted"
                      onClick={onExit}
                    >{gt`Exit demo`}</Button>
                  </header>
                  {chat()}
                </div>
                {terminal && (
                  <section
                    data-thread-terminal-drawer=""
                    data-terminal-owner="drawer"
                    className={cn(
                      "relative h-[22%] overflow-auto bg-background px-5 py-3 text-sm",
                      inset ? [paneFrame, "mt-2"] : "border-t border-border",
                    )}
                  >
                    <div className="mb-3 flex items-center gap-2 text-muted-foreground">
                      <Terminal className="size-4" />
                      {"zsh"} · {project.name}
                      <div className="ml-auto">
                        <Button
                          variant="ghost-muted"
                          size="icon-xs"
                          aria-label={gt`Close terminal`}
                          onClick={() => setTerminal(false)}
                        >
                          <X />
                        </Button>
                      </div>
                    </div>
                    <div className="font-mono text-xs leading-6">
                      <p>
                        <span className="text-primary">❯</span> {demoCopy.command}
                      </p>
                      <p className="flex items-center gap-2 text-success/80">
                        <Check className="size-3.5" />
                        {project.tests} {demoCopy.testResult}
                      </p>
                      <p>
                        <span className="text-primary">❯</span>{" "}
                        <span className="inline-block h-3.5 w-2 bg-primary align-middle" />
                      </p>
                    </div>
                  </section>
                )}
              </div>
            </main>
          )}
        </div>
      </PortalContainerContext>
    </dialog>
  );
}
