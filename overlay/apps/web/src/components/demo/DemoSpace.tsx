import { channelLabel } from "../spaces/channelLabel";
import { SpaceLibrary, libraryKey, updateLibrary } from "../spaces/SpaceLibrary";
import { dayEvents } from "../spaces/spaceStatus";
import { LibraryIcon } from "lucide-react";
import { T, useGT } from "gt-react";
import {
  FileTextIcon,
  FolderGit2,
  Globe,
  MessageSquare,
  PanelLeft,
  PanelRight,
  Terminal,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useMediaQuery } from "~/hooks/useMediaQuery";
import { cn } from "~/lib/utils";
import { Section } from "../spaces/SpaceRail";
import { Activity } from "../spaces/SpaceActivity";
import { SpaceMark } from "../spaces/SpaceMark";
import { WorkerCard } from "../spaces/SpaceCards";
import { navigateTabs, SpaceTab } from "../spaces/SpaceTabs";
import { Popover, PopoverTrigger, PopoverPopup } from "../ui/popover";
import { EyeIcon, MessageCircleQuestionIcon } from "lucide-react";
import { Button } from "../ui/button";
import { demoCopy, coordinator, workers, type DemoThread, type DemoWorker } from "./demoThreads";

type Tool = "agent" | "terminal" | "browser";
export function useDemoSpace() {
  const [pack, setPack] = useState<number | null>(null);
  const [restored, setRestored] = useState<readonly DemoThread[]>([]);
  const [docs, setDocs] = useState<string[]>([]);
  const [page, setPage] = useState<string | null>(null);
  const [day, setDay] = useState<number | null>(null);
  function show(id: string) {
    if (!docs.includes(id)) setDocs([...docs, id]);
    if (id !== libraryKey) updateLibrary("demo-atlas", { selected: id });
    setPage(id);
  }
  function dismiss(id: string) {
    const index = docs.indexOf(id);
    setDocs(docs.filter((k) => k !== id));
    if (id === page) setPage(docs[index + 1] ?? docs[index - 1] ?? null);
  }
  const [current, setCurrent] = useState(coordinator);
  const [tabs, setTabs] = useState(workers.slice(0, 2));
  const [trails, setTrails] = useState<Record<string, boolean>>({});
  const [tools, setTools] = useState<Record<string, Tool>>({});
  function select(thread: DemoThread) {
    setPage(null);
    const worker = workers.find((t) => t === thread);
    if (worker && !tabs.includes(worker)) setTabs([...tabs, worker]);
    setCurrent(thread);
  }
  function close(thread: DemoWorker) {
    const remaining = tabs.filter((t) => t !== thread);
    if (thread === current)
      setCurrent(tabs[tabs.indexOf(thread) - 1] ?? remaining[0] ?? coordinator);
    setTabs(remaining);
  }
  return {
    pack,
    setPack,
    current,
    isArchived: (t: DemoThread) =>
      workers.some((w) => w === t && w.phase === "archived") && !restored.includes(t),
    restore: () => setRestored([...restored, current]),
    docs,
    show,
    dismiss,
    page,
    day,
    setDay,
    tabs,
    select,
    close,
    ridge: trails[current.subject] ?? false,
    setRidge: (ridge: boolean) => setTrails({ ...trails, [current.subject]: ridge }),
    tool: tools[current.subject] ?? "agent",
    open: (tool: Tool) => setTools({ ...tools, [current.subject]: tool }),
  };
}

function TrailPreview({ ridge, setRidge }: { ridge: boolean; setRidge: (value: boolean) => void }) {
  const gt = useGT();

  const routes = [
    "M84 238C95 197 191 221 195 151S286 72 332 111S403 195 350 237S272 224 219 263S112 288 84 238Z",
    "M84 238C131 167 167 213 208 164S249 49 319 67S413 51 468 117S540 120 521 172S469 233 423 215S362 165 332 111",
  ];
  return (
    <div className="scrollbar-gutter-both min-h-0 flex-1 overflow-auto">
      <div className="border-y border-border bg-muted/40 px-5 py-2 text-xs text-muted-foreground">
        {"atlas.example/trails/cedar"}
      </div>
      <div className="mx-auto max-w-3xl p-6 sm:p-10">
        <h2 className="mb-4 text-xl font-medium">
          <T>Cedar Valley</T>
        </h2>
        <div className="flex gap-2 pb-4">
          {[gt`Cedar Loop`, gt`North Ridge`].map((label, i) => (
            <Button
              key={label}
              size="compact"
              variant={ridge === (i === 1) ? "secondary" : "outline"}
              aria-pressed={ridge === (i === 1)}
              onClick={() => setRidge(i === 1)}
            >
              {label}
            </Button>
          ))}
        </div>
        <svg
          viewBox="0 0 600 340"
          role="img"
          aria-label={ridge ? gt`North Ridge` : gt`Cedar Loop`}
          className="w-full rounded-xl bg-success/10"
        >
          {Array.from({ length: 22 }, (_, i) => (
            <path
              key={i}
              d="M-90 175Q0 10 180 125T420 145T690 55"
              transform={"translate(0 " + (i * 17 - 150) + ")"}
              stroke="currentColor"
              strokeOpacity=".11"
              fill="none"
            />
          ))}
          <path
            d="M480 -50Q420 50 474 97T498 221T420 380"
            className="stroke-info/40"
            strokeWidth="8"
            fill="none"
          />
          {routes.map((d, i) => (
            <path
              key={d}
              d={d}
              strokeWidth="5"
              className={ridge === (i === 1) ? "stroke-primary" : "stroke-muted-foreground/45"}
              strokeLinecap="round"
              fill="none"
            />
          ))}
          <circle
            cx="84"
            cy="238"
            r="7"
            className="fill-background stroke-primary"
            strokeWidth="4"
          />
          <text x="22" y="209" className="fill-foreground text-sm">
            <T>West gate</T>
          </text>
          <text x="342" y="48" className="fill-foreground text-sm">
            <T>North Ridge</T>
          </text>
          <text x="225" y="185" className="fill-foreground text-sm">
            <T>Cedar Loop</T>
          </text>
        </svg>
        <p className="mt-4 text-sm tabular-nums">
          {ridge ? gt`9.6 km · 610 m ascent · 3 h 45 min` : gt`5.2 km · 180 m ascent · 1 h 40 min`}
        </p>
      </div>
    </div>
  );
}

function WorkerMark({ worker, pack }: { worker: DemoWorker; pack: number | null }) {
  return (
    <SpaceMark
      attention={worker.phase === "attention" && !pack}
      working={worker.phase === "working" || (worker.phase === "attention" && !!pack)}
    />
  );
}
function DemoQuestion({ space }: { space: ReturnType<typeof useDemoSpace> }) {
  const gt = useGT();
  const [choice, setChoice] = useState<number>();
  return (
    <div className="grid gap-2 rounded-xl border border-border bg-card/50 p-3 text-sm">
      <strong>{gt`Map download size`}</strong>
      {space.pack ? (
        <p role="status">{gt`Preparing the ${{ size: space.pack }} MB pack for the field team.`}</p>
      ) : (
        <>
          <p>{gt`Which map should we send to the field team?`}</p>
          <div className="flex flex-wrap gap-2">
            {[48, 132].map((size) => (
              <Button
                key={size}
                variant={choice === size ? "default" : "outline"}
                size="sm"
                aria-pressed={choice === size}
                onClick={() => setChoice(size)}
              >
                {size} MB
              </Button>
            ))}
          </div>
          <Button
            className="justify-self-start"
            size="sm"
            disabled={!choice}
            onClick={() => choice && space.setPack(choice)}
          >{gt`Send answer`}</Button>
        </>
      )}
    </div>
  );
}
export function DemoSpace({
  space,
  chat,
  onExit,
  sidebar,
  toggleSidebar,
  mac,
}: {
  space: ReturnType<typeof useDemoSpace>;
  chat: (summary?: ReactNode) => ReactNode;
  onExit: () => void;
  sidebar: boolean;
  toggleSidebar: () => void;
  mac: boolean;
}) {
  const gt = useGT();
  const narrow = useMediaQuery({ max: 961 });
  const [sheet, setSheet] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const visible = narrow ? sheet : !collapsed;
  const { current, tabs, select, close, tool, open } = space;
  const checklist = gt`Cedar Loop field checklist`;
  const samples = [
    [checklist, "docs/field-test"],
    [gt`Download options`, "offline/pack-size"],
    [gt`Route comparison`, "routes/compare"],
    [gt`Sync test notes`, "sync/reconnect"],
    [gt`GPS trace report`, "track/gaps"],
    [gt`Offline startup times`, "test/airplane-mode"],
    [gt`West gate directions`, "routes/west-gate"],
  ] as const;
  const items = samples.map(([title, branch], i) => {
    const worker = workers.find((w) => w.branch === branch)!;
    return {
      id: branch,
      title,
      source: branch,
      thread: worker.subject,
      worker,
      savedAt: new Date(Date.parse("2026-05-14") - i * 86400000).toISOString(),
    };
  });
  const reading = !!space.page;
  const doc = items.find((d) => d.id === space.page);
  const activity = workers.map((t) => ({
    ...t,
    worker: t,
    archivedAt: space.isArchived(t) ? t.archivedAt : null,
  }));
  const events = space.day === null ? null : dayEvents(activity, space.day);
  const labels = { created: gt`Created`, shipped: gt`Shipped`, archived: gt`Archived` };
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- demo keyboard navigation stays inside the fictional workspace
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (
        !event.defaultPrevented &&
        !event.isComposing &&
        event.ctrlKey &&
        event.shiftKey &&
        !event.altKey &&
        !event.metaKey &&
        event.code === "KeyS"
      ) {
        event.preventDefault();
        space.show(libraryKey);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [space]);
  const phases = {
    attention: gt`Needs you`,
    ready: gt`Ready to Ship`,
    working: gt`Running`,
    waiting: gt`Waiting`,
    idle: gt`Idle`,
    scheduled: gt`Scheduled`,
    archived: gt`Archived`,
  };
  const group = (phase: string) =>
    workers.filter((w) =>
      w.phase === "attention" && space.pack
        ? phase === "working"
        : w.phase === "archived" && !space.isArchived(w)
          ? phase === "idle"
          : w.phase === phase,
    );
  const tools = [
    ["agent", gt`Agent`, MessageSquare],
    ["terminal", gt`Terminal`, Terminal],
    ["browser", gt`Browser`, Globe],
  ] as const;
  return (
    <main
      className={cn("relative flex min-w-0 flex-1 overflow-hidden", sidebar && "max-md:hidden")}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            "drag-region flex h-12 shrink-0 items-center gap-1 px-2",
            mac && !sidebar && "pl-24",
          )}
        >
          <Button
            size="icon-xs"
            variant="ghost-muted"
            aria-label={gt`Toggle sidebar`}
            aria-pressed={sidebar}
            onClick={toggleSidebar}
          >
            <PanelLeft />
          </Button>
          <div
            role="tablist"
            aria-label={gt`Channel tabs`}
            onKeyDown={navigateTabs}
            className="flex min-w-0 flex-1 items-end gap-1 self-end"
          >
            <SpaceTab
              label={channelLabel(coordinator.subject)}
              active={!reading && current === coordinator}
              select={() => select(coordinator)}
            />
            <div
              data-drag-region-clipped-no-drag=""
              className="flex min-w-0 items-end gap-1 overflow-x-auto p-px pb-0 [scrollbar-width:none]"
            >
              {tabs.map((t) => (
                <SpaceTab
                  key={t.branch}
                  label={t.subject}
                  active={!reading && t === current}
                  icon={<WorkerMark worker={t} pack={space.pack} />}
                  select={() => select(t)}
                  close={() => close(t)}
                />
              ))}
              {space.docs.map((id) => (
                <SpaceTab
                  key={id}
                  label={items.find((item) => item.id === id)?.title ?? gt`Artifacts`}
                  active={space.page === id}
                  icon={id === libraryKey ? <LibraryIcon /> : <FileTextIcon />}
                  select={() => space.show(id)}
                  close={() => space.dismiss(id)}
                />
              ))}
            </div>
          </div>
          <Button
            variant="ghost-muted"
            size="icon-xs"
            aria-label={gt`Channel threads`}
            aria-expanded={visible}
            onClick={() => (narrow ? setSheet(!sheet) : setCollapsed(!collapsed))}
          >
            <PanelRight />
          </Button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-lg bg-background ring-1 ring-border">
          {space.page === libraryKey ? (
            <SpaceLibrary scope="demo-atlas" items={items} open={space.show} demo />
          ) : doc ? (
            <article className="mx-auto w-full max-w-2xl overflow-auto p-8">
              <Button
                className="float-right"
                size="compact"
                variant="ghost-muted"
                onClick={onExit}
              >{gt`Exit demo`}</Button>
              <button
                type="button"
                className="cursor-pointer text-sm text-muted-foreground hover:underline"
                onClick={() => select(doc.worker)}
              >
                {gt`From ${{ thread: doc.thread }}`}
              </button>
              <h2 className="mb-6 mt-4 text-xl font-semibold">{doc.title}</h2>
              {doc.id !== "docs/field-test" ? (
                <p>{doc.worker.answer}</p>
              ) : (
                <ol className="list-decimal space-y-4 pl-6">
                  <li>
                    <T>At the west gate, turn on airplane mode and time the first map load.</T>
                  </li>
                  <li>
                    <T>
                      Mark any missed turns on the north switchback. Record the battery level at the
                      ridge.
                    </T>
                  </li>
                  <li>
                    <T>Reconnect at the trailhead and confirm that all notes sync.</T>
                  </li>
                </ol>
              )}
            </article>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-1 border-b border-border/60 px-2 py-1">
                <div
                  role="tablist"
                  aria-label={gt`Thread resources`}
                  onKeyDown={navigateTabs}
                  className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]"
                >
                  {tools.map(([id, label, Icon]) => (
                    <SpaceTab
                      key={id}
                      label={label}
                      resource
                      active={id === tool}
                      select={() => open(id)}
                      icon={<Icon />}
                    />
                  ))}
                </div>
                <Button
                  size="compact"
                  variant="ghost-muted"
                  onClick={onExit}
                >{gt`Exit demo`}</Button>
              </div>
              {tool === "browser" ? (
                <TrailPreview ridge={space.ridge} setRidge={space.setRidge} />
              ) : tool === "terminal" ? (
                <div className="p-5 font-mono text-sm leading-7">
                  <p className="text-muted-foreground">
                    {coordinator.project.name} · {current.branch}
                  </p>
                  <p>❯ {demoCopy.command}</p>
                  <p className="text-success">
                    ✓ {current.project.tests} {demoCopy.testResult}
                  </p>
                  <p>❯</p>
                </div>
              ) : (
                chat(
                  current === coordinator ? (
                    <div className="grid gap-1.5">
                      <DemoQuestion space={space} />
                      <details>
                        <summary className="cursor-pointer py-1 text-xs text-muted-foreground">{gt`2 thread updates`}</summary>
                        {workers
                          .filter((w) => w.phase === "working" || w.phase === "waiting")
                          .map((t) => (
                            <WorkerCard
                              key={t.branch}
                              icon={<WorkerMark worker={t} pack={space.pack} />}
                              title={t.subject}
                              label={phases[t.phase]}
                              detail={t.excerpt}
                              open={() => select(t)}
                            />
                          ))}
                      </details>
                    </div>
                  ) : current.branch === "offline/pack-size" ? (
                    <DemoQuestion space={space} />
                  ) : null,
                )
              )}
            </>
          )}
        </div>
      </div>
      {visible && (
        <aside
          aria-label={gt`Channel threads`}
          className={cn(
            "flex w-[clamp(17.5rem,23vw,22rem)] shrink-0 flex-col overflow-y-auto overscroll-contain bg-sidebar px-2 pb-6 text-sidebar-foreground [&>*]:shrink-0",
            narrow && "absolute inset-y-0 right-0 z-10 max-w-full border-l border-border shadow-xl",
          )}
        >
          <div className="px-2 text-sm">
            <div className="flex h-12 items-center justify-between">
              <h2 className="font-semibold">{channelLabel(coordinator.subject)}</h2>
              {narrow && (
                <Button
                  size="icon-xs"
                  variant="ghost-muted"
                  aria-label={gt`Close Channel threads`}
                  onClick={() => setSheet(false)}
                >
                  <X />
                </Button>
              )}
            </div>
            <p className="leading-relaxed">
              <T>
                Get Atlas ready for Friday’s walk. Twelve testers will take Cedar Loop offline and
                sync their notes back at the trailhead.
              </T>
            </p>
            <div className="mt-2 flex items-center gap-1.5 text-muted-foreground">
              <FolderGit2 className="size-4" />
              {coordinator.project.name}
              <span className="ml-auto text-xs">{coordinator.project.machine}</span>
            </div>
            <Section title={gt`Activity`}>
              {" "}
              <Activity
                members={activity}
                selectedDay={space.day}
                onDay={space.setDay}
                now={Date.parse("2026-05-14T12:00Z")}
              />
            </Section>
          </div>
          {events && (
            <div className="mt-4 px-2 text-xs">
              <span>{new Date(space.day!).toISOString().slice(0, 10)} UTC</span>{" "}
              <Button
                variant="ghost-muted"
                size="compact"
                onClick={() => space.setDay(null)}
              >{gt`Show All Threads`}</Button>
              {Object.values(events).every((rows) => !rows.length) && (
                <p>{gt`No thread activity on this day.`}</p>
              )}
            </div>
          )}
          {Object.entries(events ? labels : phases).map(([phase, title]) => {
            const rows = events
              ? events[phase as keyof typeof labels].map((e) => e.worker)
              : group(phase);
            if (!rows.length) return null;
            return (
              <Section
                key={phase}
                title={title}
                count={rows.length}
                alwaysCount
                collapsed={!events && phase === "archived"}
              >
                {rows.map((t) => (
                  <div key={t.branch} className="flex items-center">
                    <button
                      type="button"
                      aria-current={!reading && t === current ? "page" : undefined}
                      onClick={() => {
                        select(t);
                        setSheet(false);
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm leading-4.5 hover:bg-sidebar-row-hover aria-[current=page]:bg-primary/15"
                    >
                      <WorkerMark worker={t} pack={space.pack} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{t.subject}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {t.phase === "attention" && space.pack
                            ? gt`Preparing ${{ size: space.pack }} MB pack`
                            : t.excerpt}
                        </span>
                      </span>
                      {t.pr && <span className="text-xs text-success">#{t.pr}</span>}
                    </button>
                    {!space.isArchived(t) && (
                      <Popover>
                        <PopoverTrigger
                          render={<Button variant="ghost-muted" size="icon-xs" />}
                          aria-label={gt`Peek at thread`}
                        >
                          {phase === "attention" ? (
                            <MessageCircleQuestionIcon className="text-warning" />
                          ) : (
                            <EyeIcon />
                          )}
                        </PopoverTrigger>
                        <PopoverPopup width="lg" side="left" className="max-w-[90vw]">
                          <div className="grid gap-2 text-sm">
                            <strong>{t.subject}</strong>
                            <p>{t.answer}</p>
                            {t.phase === "attention" && <DemoQuestion space={space} />}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                select(t);
                                setSheet(false);
                              }}
                            >{gt`Open thread`}</Button>
                          </div>
                        </PopoverPopup>
                      </Popover>
                    )}
                  </div>
                ))}
              </Section>
            );
          })}
          {!events && (
            <Section title={gt`Artifacts`} count={items.length}>
              {items.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.title}
                  aria-current={space.page === item.id ? "page" : undefined}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sidebar-row-hover aria-[current=page]:bg-primary/15"
                  onClick={() => {
                    space.show(item.id);
                    setSheet(false);
                  }}
                >
                  <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block truncate">{item.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.thread}
                    </span>
                  </span>
                </button>
              ))}
              <div className="pl-6">
                <Button
                  size="sm"
                  variant="ghost-muted"
                  onClick={() => {
                    space.show(libraryKey);
                    setSheet(false);
                  }}
                >{gt`Show All ${{ count: items.length }}`}</Button>
              </div>
            </Section>
          )}
        </aside>
      )}
    </main>
  );
}
