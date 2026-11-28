import createClient from "openapi-fetch";
import type { paths } from "./schema";

/** The typed API client. Every route and body is checked against the generated schema.
 * `fetch` is looked up on each call, so tests can replace it. */
export const api = createClient<paths>({
  baseUrl: globalThis.location?.origin ?? "",
  fetch: (request) => globalThis.fetch(request),
});

/** An error to show the user: a plain message, plus a message per field when a form was refused. */
export class ApiError extends Error {
  readonly fields: Record<string, string>;
  readonly status: number;

  constructor(message: string, status = 0, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

type Result<T> = { data?: T; error?: unknown; response: Response };

/** Returns the data of a call, or throws an ApiError with a plain message (R-Q-4). */
export async function unwrap<T>(call: Promise<Result<T>>, failure: string): Promise<T> {
  let result: Result<T>;
  try {
    result = await call;
  } catch {
    throw new ApiError("Couldn't reach Accountable. Check that it's still running, then try again.");
  }
  if (result.response.ok) return result.data as T;
  const body = (result.error ?? {}) as { detail?: unknown; fields?: Record<string, string> };
  const fields = body.fields ?? {};
  if (result.response.status === 404)
    throw new ApiError("That record no longer exists. It may have been deleted.", 404);
  if (result.response.status === 422) {
    throw new ApiError(typeof body.detail === "string" ? body.detail : failure, 422, fields);
  }
  throw new ApiError(`${failure} Try again.`, result.response.status);
}
