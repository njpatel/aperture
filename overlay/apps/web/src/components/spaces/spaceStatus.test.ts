import { presentThreadShell } from "@t3tools/client-runtime/state/models";
import { EnvironmentId, RuntimeRequestId } from "@t3tools/contracts";
import { DateTime } from "effect";
import { makeThreadFixture } from "../../test-fixtures";
import { canReply } from "./channelRequest";
import { spaceStatus } from "./spaceStatus";
import { expect, it } from "vite-plus/test";
import { dayEvents, spaceActivity } from "./spaceStatus";

const today = Date.UTC(2026, 11, 18, 12);
const day = (daysAgo: number) => new Date(Date.UTC(2026, 11, 18 - daysAgo, 9)).toISOString();
const worker = { createdAt: day(2), archivedAt: null, shippedAt: null };

it("counts a merged worker once even if it was archived later", () => {
  const result = spaceActivity(
    [
      worker,
      { ...worker, shippedAt: day(1), archivedAt: day(0) },
      { ...worker, archivedAt: day(0) },
      { ...worker, settledAt: day(0) },
    ],
    today,
  );
  expect(result.bins).toHaveLength(7);
  expect(result.bins.slice(-3).map((b) => b.open)).toEqual([4, 3, 1]);
  expect(result.bins.at(-3)?.created).toBe(4);
  expect(result).toMatchObject({ shipped: 1, archived: 1, open: 1 });
});

it("carries existing workers into a 30-day window without moving old events into it", () => {
  const old = { ...worker, createdAt: day(45) };
  const result = spaceActivity(
    [old, { ...old, shippedAt: day(35) }, { ...old, archivedAt: day(29) }],
    today,
  );
  expect(result.bins).toHaveLength(30);
  expect(result.bins[0]).toMatchObject({ created: 0, shipped: 0, archived: 1, open: 1 });
  expect(result).toMatchObject({ shipped: 0, archived: 1, open: 1 });
});

it("keeps the day view and chart in sync across UTC midnight", () => {
  const midnight = Date.UTC(2026, 11, 18);
  const earlier = new Date(midnight - 1).toISOString();
  const start = new Date(midnight).toISOString();
  const sameDay = { ...worker, createdAt: start, archivedAt: day(0) };
  const shipped = { createdAt: earlier, shippedAt: start, archivedAt: day(0) };
  const members = [sameDay, shipped];
  expect(dayEvents(members, midnight)).toEqual({
    created: [sameDay],
    archived: [sameDay],
    shipped: [shipped],
  });
  expect(spaceActivity(members, today).bins.at(-1)).toMatchObject({
    day: midnight,
    created: 1,
    archived: 1,
    shipped: 1,
    open: 0,
  });
});

const machine = EnvironmentId.make("studio");
const source = {
  ...makeThreadFixture().source,
  group: { id: "cedar", name: "Cedar" },
  title: "Route",
};
const pending = {
  id: RuntimeRequestId.make("route"),
  kind: "user_input" as const,
  createdAt: DateTime.makeUnsafe(day(0)),
};
const target = presentThreadShell(machine, { ...source, pendingRuntimeRequest: pending });

it("rejects stale requests, a lost connection, changed permissions and matching IDs on another machine", () => {
  expect(canReply(target, target, true, true)).toBe(true);
  expect(canReply(target, target, false, true)).toBe(false);
  expect(canReply(target, target, true, false)).toBe(false);
  expect(canReply(target, null, true, true)).toBe(false);
  const other = presentThreadShell(EnvironmentId.make("laptop"), target.source);
  expect(canReply(target, other, true, true)).toBe(false);
  for (const request of [
    null,
    { ...pending, userOnly: true },
    { ...pending, id: RuntimeRequestId.make("new") },
  ]) {
    const next = presentThreadShell(machine, { ...source, pendingRuntimeRequest: request });
    expect(canReply(target, next, true, true)).toBe(false);
  }
});

it("keeps pending decisions, reviewable plans and dependency waits distinct", () => {
  expect(spaceStatus(target, day(0))).toBe("attention");
  expect(spaceStatus({ ...target, archivedAt: day(0) }, day(0))).toBe("archived");
  const thread = presentThreadShell(machine, { ...source, pendingRuntimeRequest: null });
  expect(spaceStatus({ ...thread, hasActionableProposedPlan: true }, day(0))).toBe("review");
  expect(spaceStatus({ ...thread, blockedOnThreadWait: true }, day(0))).toBe("waiting");
  expect(spaceStatus({ ...thread, settledOverride: "settled" }, day(0))).toBe("settled");
});
