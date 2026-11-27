// GET /api/meta, loaded once when the app starts: today's date in the app's time
// zone, and the stages with their usual probabilities. Everything that needs
// "today" or a stage's label reads it from here, never from the browser's clock.
import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext } from "react";
import { api, unwrap } from "./client";
import { keys } from "./queries";
import type { Meta, Stage, StageMeta } from "./types";

const MetaContext = createContext<Meta | null>(null);

export function MetaProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const { data, error } = useQuery({
    queryKey: keys.meta,
    queryFn: () => unwrap(api.GET("/api/meta"), "Couldn't start Accountable."),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
  if (error) {
    return (
      <div role="alert" style={{ padding: 40 }}>
        <h1>Accountable can't reach its data</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          {error.message}
        </p>
      </div>
    );
  }
  if (!data) return <>{fallback}</>;
  return <MetaContext.Provider value={data}>{children}</MetaContext.Provider>;
}

/** For tests: provide a fixed Meta without the network. */
export function StaticMeta({ value, children }: { value: Meta; children: ReactNode }) {
  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
}

export function useMeta(): Meta {
  const meta = useContext(MetaContext);
  if (!meta) throw new Error("useMeta must be used inside MetaProvider");
  return meta;
}

export function useStage(stage: Stage): StageMeta {
  const meta = useMeta();
  const found = meta.stages.find((s) => s.key === stage);
  if (!found) throw new Error(`Unknown stage ${stage}`);
  return found;
}
