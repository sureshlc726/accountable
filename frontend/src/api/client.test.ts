import { mockApi } from "../test/render";
import { api, ApiError, unwrap } from "./client";

const loadDeals = () => unwrap(api.GET("/api/deals"), "Couldn't load deals.");

async function failureOf(call: Promise<unknown>): Promise<ApiError> {
  const error = await call.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof ApiError)) throw new Error("Expected the call to fail with an ApiError");
  return error;
}

test("a successful call returns its data", async () => {
  mockApi({ "GET /api/deals": () => [{ id: 1 }] });
  await expect(loadDeals()).resolves.toEqual([{ id: 1 }]);
});

test("when the backend can't be reached, the message says so in plain words (R-Q-4)", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  const error = await failureOf(loadDeals());
  expect(error.message).toBe("Couldn't reach Accountable. Check that it's still running, then try again.");
  expect(error.status).toBe(0);
});

test("a missing record says it may have been deleted (R-Q-4)", async () => {
  mockApi({ "GET /api/deals": () => Response.json({ detail: "Not found" }, { status: 404 }) });
  const error = await failureOf(loadDeals());
  expect(error.message).toBe("That record no longer exists. It may have been deleted.");
  expect(error.status).toBe(404);
});

test("a refused form shows the backend's message and a message per field (R-REC-1)", async () => {
  mockApi({
    "GET /api/deals": () =>
      Response.json({ detail: "Check the highlighted fields.", fields: { name: "Enter a name" } }, { status: 422 }),
  });
  const error = await failureOf(loadDeals());
  expect(error.message).toBe("Check the highlighted fields.");
  expect(error.status).toBe(422);
  expect(error.fields).toEqual({ name: "Enter a name" });
});

test("a refused form without a readable message falls back to the plain failure message", async () => {
  mockApi({ "GET /api/deals": () => Response.json({ detail: [{ loc: ["body", "name"] }] }, { status: 422 }) });
  const error = await failureOf(loadDeals());
  expect(error.message).toBe("Couldn't load deals.");
  expect(error.fields).toEqual({});
});

test("any other failure asks the user to try again (R-Q-4)", async () => {
  mockApi({ "GET /api/deals": () => new Response("Internal Server Error", { status: 500 }) });
  const error = await failureOf(loadDeals());
  expect(error.message).toBe("Couldn't load deals. Try again.");
  expect(error.status).toBe(500);
});
