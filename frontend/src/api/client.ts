import createClient from "openapi-fetch";
import { authClient } from "../auth/supabase";
import type { paths } from "./schema";

async function withToken(request: Request, token: string | undefined): Promise<Response> {
  const headers = new Headers(request.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return globalThis.fetch(new Request(request, { headers }));
}

/** Every request carries the sign-in token. A 401 renews the session once and repeats the
 * request; if renewing fails, the session ends and the sign-in screen shows (R-AUTH-4). */
async function signedInFetch(request: Request): Promise<Response> {
  const auth = await authClient();
  const { data } = await auth.getSession();
  const response = await withToken(request.clone(), data.session?.access_token);
  if (response.status !== 401) return response;
  const renewed = await auth.refreshSession();
  const token = renewed.data.session?.access_token;
  if (renewed.error || !token) {
    await auth.signOut({ scope: "local" });
    return response;
  }
  return withToken(request, token);
}

/** The typed API client. Every route and body is checked against the generated schema.
 * `fetch` is looked up on each call, so tests can replace it. */
export const api = createClient<paths>({
  baseUrl: globalThis.location?.origin ?? "",
  fetch: signedInFetch,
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
  if (result.response.status === 401) throw new ApiError("Your session ended. Sign in again.", 401);
  if (result.response.status === 404)
    throw new ApiError("That record no longer exists. It may have been deleted.", 404);
  if (result.response.status === 422) {
    throw new ApiError(typeof body.detail === "string" ? body.detail : failure, 422, fields);
  }
  throw new ApiError(`${failure} Try again.`, result.response.status);
}
