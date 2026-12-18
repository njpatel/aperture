import type { ProjectIconColor } from "@t3tools/contracts";

export interface DemoProject {
  name: string;
  icon: string;
  color: ProjectIconColor;
  machine: string;
  tests: number;
}

const atlas: DemoProject = {
  name: "Atlas",
  icon: "AT",
  color: "amber",
  machine: "This Mac",
  tests: 48,
};
const grove: DemoProject = {
  name: "Grove UI",
  icon: "GU",
  color: "emerald",
  machine: "This Mac",
  tests: 92,
};
const relay: DemoProject = {
  name: "Relay",
  icon: "RL",
  color: "sky",
  machine: "Studio",
  tests: 135,
};
const ember: DemoProject = {
  name: "Field Notes",
  icon: "FN",
  color: "violet",
  machine: "Studio",
  tests: 64,
};

export interface DemoThread {
  project: DemoProject;
  subject: string;
  age: string;
  branch: string;
  pr?: number;
  question: string;
  answer: string;
  followUp?: { question: string; answer: string };
}

export const featured: DemoThread = {
  project: atlas,
  subject: "Speed up map loading",
  age: "2m",
  branch: "perf/map-tiles",
  pr: 248,
  question: "The map takes a second to catch up when I zoom out. Can you find the bottleneck?",
  answer:
    "The map was fetching tiles for every zoom level along the way. I changed it to cancel stale requests and reuse tiles that are already in memory.",
  followUp: {
    question: "How does that look on a slower connection?",
    answer:
      "I replayed the same route 20 times on simulated 4G. The map now settles in under half a second on a typical zoom. The biggest gain came from skipping requests for tiles that never reach the screen.",
  },
};

export const demoThreads: DemoThread[] = [
  featured,
  {
    project: atlas,
    subject: "Offline trail packs",
    age: "12m",
    branch: "feat/offline",
    question: "Can I still open a saved hike with my phone in airplane mode?",
    answer:
      "Yes. Each saved hike includes the route, elevation profile and a strip of map tiles around the trail. I added a download size estimate so you can choose how much detail to keep.",
  },
  {
    project: atlas,
    subject: "Redesign the route picker",
    age: "36m",
    branch: "ui/routes",
    pr: 246,
    question: "Make it easier to compare two routes before heading out.",
    answer:
      "The picker now puts distance, climbing and estimated time on the same line. Selecting a route highlights it on the map and leaves the alternatives visible in gray.",
  },
  {
    project: atlas,
    subject: "Elevation profile labels",
    age: "1h",
    branch: "fix/elevation",
    question: "The summit label collides with the last mile marker on narrow screens.",
    answer:
      "I moved the summit label above the curve and hid intermediate ticks when they overlap. The first and last markers stay visible at every width.",
  },
  {
    project: grove,
    subject: "Keyboard navigation in menus",
    age: "8m",
    branch: "fix/menus",
    pr: 112,
    question: "Can we make the nested menus work with just a keyboard?",
    answer:
      "Right opens the submenu and focuses its first item. Left returns to the parent item. Escape closes one level at a time and restores focus to the original button.",
  },
  {
    project: grove,
    subject: "New color tokens",
    age: "45m",
    branch: "theme/dusk",
    question: "Give the dark palette softer borders without losing the focus outline.",
    answer:
      "I separated the pane border from the focus ring. Panes use a warm gray hairline. Keyboard focus still uses the brighter amber from the active theme.",
  },
  {
    project: grove,
    subject: "Calendar range selection",
    age: "2h",
    branch: "feat/calendar",
    question: "What happens if I pick an end date before the start?",
    answer:
      "The calendar swaps the two dates and highlights the resulting range. Picking the same day twice creates a one-day range.",
  },
  {
    project: grove,
    subject: "Publish the icon set",
    age: "5h",
    branch: "release/icons",
    pr: 109,
    question: "Check that importing one icon doesn't bundle the whole library.",
    answer:
      "The sample app imports just the compass. Its production bundle includes the compass path and the shared SVG wrapper. All 86 other paths were removed.",
  },
  {
    project: relay,
    subject: "Retry failed deliveries",
    age: "18m",
    branch: "feat/retries",
    pr: 384,
    question: "How do we handle a webhook that times out after the receiver has processed it?",
    answer:
      "Every retry carries the same delivery ID. Receivers can use that ID to ignore duplicates. The delivery log now shows each attempt and its response time.",
  },
  {
    project: relay,
    subject: "Trace slow requests",
    age: "52m",
    branch: "perf/traces",
    question: "Where does the extra time go on the slowest requests?",
    answer:
      "Most of the delay is in the queue before a worker picks up the job. I added separate spans for queue time and execution so the next trace shows both.",
  },
  {
    project: relay,
    subject: "Stream large exports",
    age: "3h",
    branch: "perf/export",
    pr: 379,
    question: "Keep memory usage flat when someone exports a month of events.",
    answer:
      "The exporter writes each page directly to the response. The million-row fixture peaked at 36 MB and the first rows arrived in 140 ms.",
  },
  {
    project: relay,
    subject: "Document rate limits",
    age: "6h",
    branch: "docs/limits",
    question: "Show an example of backing off when a request is rate limited.",
    answer:
      "The example reads the retry delay from the response and waits before sending another batch. I included a fallback for older responses that omit the header.",
  },
  {
    project: ember,
    subject: "Photo journal layout",
    age: "26m",
    branch: "ui/journal",
    pr: 73,
    question: "Can the journal keep the original crop on portrait photos?",
    answer:
      "Portrait shots now span two rows. Wider photos share a row when their aspect ratios fit. The detail view always displays the entire photo.",
  },
  {
    project: ember,
    subject: "Search handwritten notes",
    age: "2h",
    branch: "feat/search",
    question: "Can we surface the matching sentence in search results?",
    answer:
      "Each result now includes a short excerpt with the matching words highlighted. Selecting it opens the note at the first match.",
  },
  {
    project: ember,
    subject: "Restore scroll position",
    age: "4h",
    branch: "fix/restore",
    question: "Opening a photo and going back jumps me to the top of the journal.",
    answer:
      "The journal now remembers the top visible entry and its offset. When a photo finishes loading, the same entry stays in place.",
  },
  {
    project: ember,
    subject: "Weekend release notes",
    age: "1d",
    branch: "release/1.8",
    question: "Write a short release note for the new journal.",
    answer:
      "Find a moment by searching the words you wrote beside it. Browse full-size photos, then return to the exact spot you left in your journal.",
  },
];

export const demoCopy = {
  metric: "Map performance",
  before: "Before",
  after: "After",
  mapStatus: "Compared 20 runs · 3 files changed",
  status: "Reviewed changes · Checks passed",
  command: "pnpm test",
  testResult: "tests passed",
};

export const coordinator: DemoThread = {
  project: atlas,
  subject: "cedar-loop",
  branch: "main",
  age: "now",
  question: "Can we take Atlas out on the ridge this Friday?",
  answer:
    "Yes, if we keep the first walk to Cedar Loop. The map opens in airplane mode and the new route picker is ready to merge. Two things still need a field check.",
  followUp: {
    question: "What do you need from me before we go?",
    answer:
      "Pick a download size. I’d send everyone the 48 MB pack tonight. It covers the whole loop, and the 132 MB version only adds detail beyond the trail. I’ll keep the sync test running overnight.",
  },
};

export interface DemoWorker extends DemoThread {
  phase: "attention" | "waiting" | "ready" | "working" | "idle" | "scheduled" | "archived";
  excerpt: string;
  createdAt: string;
  archivedAt: string | null;
  shippedAt: string | null;
}

export const workers: DemoWorker[] = [
  {
    subject: "Map download size",
    phase: "attention",
    excerpt: "Choose 48 MB or 132 MB",
    question: "How much of Cedar Loop should we cache?",
    answer:
      "The 48 MB pack covers the route and 500 m on either side. The larger pack adds every side trail at full detail. Which one should I send to the field team?",
    branch: "offline/pack-size",
    age: "1m",
    createdAt: "2026-05-14",
    archivedAt: null,
    shippedAt: null,
    project: atlas,
  },
  {
    subject: "Compare nearby trails",
    phase: "ready",
    excerpt: "Approved · All checks passed",
    pr: 253,
    question: "Can we compare the two walks without opening a second map?",
    answer:
      "Yes. Both walks now share a map. Choosing a route updates the distance and climb below it. Open Browser to try switching between them.",
    branch: "routes/compare",
    age: "9m",
    createdAt: "2026-05-09",
    archivedAt: null,
    shippedAt: null,
    project: atlas,
  },
  {
    subject: "Sync after reconnect",
    phase: "working",
    excerpt: "Replaying 18 offline edits",
    question: "What happens if two people edit the same waypoint offline?",
    answer:
      "Both notes survived the first pass. I’m replaying the edits in reverse order to check that every phone ends up with the same route.",
    branch: "sync/reconnect",
    age: "now",
    createdAt: "2026-05-12",
    archivedAt: null,
    shippedAt: null,
    project: atlas,
  },
  {
    subject: "GPS drift under trees",
    phase: "waiting",
    excerpt: "Waiting for a second GPS trace",
    question: "Why does the trace cut across the creek?",
    answer:
      "We lost GPS for 23 seconds under the trees. I’m checking whether the phone recorded enough points on the bend to draw the switchback accurately.",
    branch: "track/gaps",
    age: "now",
    createdAt: "2026-05-14",
    archivedAt: null,
    shippedAt: null,
    project: atlas,
  },
  {
    subject: "Airplane mode test",
    phase: "idle",
    excerpt: "All 12 devices opened the map",
    question: "Can we start the walk with no signal?",
    answer:
      "All 12 phones opened Cedar Loop after a cold restart in airplane mode. The oldest phone took 1.8 seconds. The others took less than a second.",
    branch: "test/airplane-mode",
    age: "1h",
    createdAt: "2026-05-06",
    archivedAt: null,
    shippedAt: null,
    project: atlas,
  },
  {
    subject: "Weather check",
    phase: "scheduled",
    excerpt: "Friday at 07:00",
    question: "When will we check the forecast?",
    answer: "The final weather check runs at 07:00 on Friday, before the group leaves.",
    branch: "field/weather",
    age: "2h",
    createdAt: "2026-05-13",
    archivedAt: null,
    shippedAt: null,
    project: atlas,
  },
  {
    subject: "Trailhead directions",
    phase: "archived",
    excerpt: "Moved the pin to the west gate",
    question: "Where should everyone meet?",
    answer:
      "The west gate has bike parking and a water fountain. I moved the starting pin there and updated the invite.",
    branch: "routes/west-gate",
    age: "3d",
    createdAt: "2026-05-03",
    archivedAt: "2026-05-11",
    shippedAt: "2026-05-10",
    project: atlas,
  },
  {
    subject: "Field checklist",
    phase: "archived",
    excerpt: "Shared with all 12 testers",
    question: "What should we record on the walk?",
    answer:
      "Each tester has a checklist for map startup, missed turns and battery use. The last step asks them to sync their notes back at the trailhead.",
    branch: "docs/field-test",
    age: "5d",
    createdAt: "2026-05-02",
    archivedAt: "2026-05-09",
    shippedAt: null,
    project: atlas,
  },
];
