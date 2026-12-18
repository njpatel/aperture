import { T, useGT } from "gt-react";
import { spaceActivity, type ActivityMember } from "./spaceStatus";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

export function Activity({
  members,
  now,
  selectedDay,
  onDay,
}: {
  members: readonly ActivityMember[];
  now: number;
  selectedDay: number | null;
  onDay: (day: number | null) => void;
}) {
  const gt = useGT();
  const { bins, open, shipped, archived } = spaceActivity(members, now);
  const n = bins.length;
  const step = 156 / (n - 1);
  const peak = Math.max(1, ...bins.map((b) => b.open));
  const bars = Math.max(1, ...bins.map((b) => b.shipped + b.archived));
  const points = bins.map((b, i) => ({ ...b, x: 5 + i * step, y: 32 - (27 * b.open) / peak }));
  const path = points.map((p) => p.x + "," + p.y).join(" ");
  const label = gt`Last ${{ n }} days. The line shows open threads. Bars count threads shipped by merged PRs or archived without shipping. History uses current thread records.`;
  return (
    <div className="mt-1 flex items-center gap-4 text-xs text-muted-foreground">
      <div className="relative min-w-0 flex-1">
        <svg viewBox="0 0 166 42" className="w-full" role="img" aria-label={label}>
          <path d="M0 39H166" stroke="currentColor" opacity=".25" />
          <polygon points={"5,39 " + path + " 161,39"} fill="currentColor" opacity=".08" />
          <polyline
            points={path}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="161" cy={points.at(-1)?.y} r="2.5" fill="currentColor" />
          {points.map(({ day, x, shipped, archived }) => {
            const width = Math.min(6, step * 0.7);

            return (
              <g key={day}>
                <rect
                  x={x - width / 2}
                  y={39 - (16 * archived) / bars}
                  width={width}
                  height={(16 * archived) / bars}
                  fill="currentColor"
                  opacity=".35"
                />
                <rect
                  x={x - width / 2}
                  y={39 - (16 * (archived + shipped)) / bars}
                  width={width}
                  height={(16 * shipped) / bars}
                  className="fill-success/65"
                />
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex">
          {points.map(({ day, created, shipped, archived, open, x }, index) => {
            const date = new Date(day).toLocaleDateString(undefined, { timeZone: "UTC" }) + " UTC";
            const hint = gt`${{ date }} · ${{ created }} created · ${{ shipped }} shipped · ${{ archived }} archived · ${{ open }} open`;
            const left = index === 0 ? 0 : x - step / 2;
            const right = index === n - 1 ? 166 : x + step / 2;
            return (
              <Tooltip key={day}>
                <TooltipTrigger
                  render={<button type="button" />}
                  aria-pressed={day === selectedDay}
                  aria-label={hint}
                  style={{ width: ((right - left) * 100) / 166 + "%" }}
                  className="h-full cursor-pointer hover:bg-foreground/10 aria-pressed:bg-primary/25"
                  onClick={() => onDay(selectedDay === day ? null : day)}
                />
                <TooltipPopup>{hint}</TooltipPopup>
              </Tooltip>
            );
          })}
        </div>
      </div>
      <Tooltip>
        <TooltipTrigger
          render={<div />}
          className="grid grid-cols-[auto_auto_1fr] items-center gap-x-1.5 gap-y-0.5 tabular-nums"
        >
          <span className="size-2 rounded-xs bg-success/65" />
          <span>{shipped}</span>
          <T>shipped</T>
          <span className="size-2 rounded-xs bg-muted-foreground/50" />
          <span>{archived}</span>
          <T>archived</T>
          <span className="h-px w-2 bg-current" />
          <span>{open}</span>
          <T>open</T>
        </TooltipTrigger>
        <TooltipPopup>{label}</TooltipPopup>
      </Tooltip>
    </div>
  );
}
