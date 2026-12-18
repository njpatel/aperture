import { createContext, lazy, Suspense, use, useState, type ReactNode } from "react";

const Workspace = lazy(() => import("./DemoWorkspace"));
type DemoView = "threads" | "space";
const OpenDemo = createContext<(view?: DemoView) => void>(() => {});

export function useOpenDemo() {
  return use(OpenDemo);
}

export function DemoMode({ children }: { children: ReactNode }) {
  const [view, setView] = useState<DemoView | null>(null);
  return (
    <OpenDemo value={(next = "threads") => setView(next)}>
      {children}
      {view && (
        <Suspense fallback={null}>
          <Workspace startInSpace={view === "space"} onExit={() => setView(null)} />
        </Suspense>
      )}
    </OpenDemo>
  );
}
