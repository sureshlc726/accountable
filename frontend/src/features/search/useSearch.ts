import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, unwrap } from "../../api/client";
import type { SearchResults } from "../../api/types";

export const MIN_SEARCH_LENGTH = 2;
const WAIT_MS = 150;

/** `value` once it has stayed the same for `wait` ms. Even the first value waits. */
function useSettled(value: string, wait: number): string {
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}

/** The top bar's search: asks the backend 150ms after the last key, once 2 characters are
 * typed, and keeps the previous results on screen while the next ones load (R-SRCH-2). */
export function useSearch(typed: string) {
  const q = useSettled(typed.trim(), WAIT_MS);
  const active = typed.trim().length >= MIN_SEARCH_LENGTH;
  const query = useQuery({
    queryKey: ["search", q],
    queryFn: () => unwrap(api.GET("/api/search", { params: { query: { q } } }), "Couldn't search."),
    enabled: q.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
  });
  const results: SearchResults | undefined = query.data;
  return { active, results, firstLoad: active && !results && !query.isError, failed: query.isError };
}
