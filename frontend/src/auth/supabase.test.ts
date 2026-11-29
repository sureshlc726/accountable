import { createClient } from "@supabase/supabase-js";
import { mockApi } from "../test/render";

vi.unmock("./supabase");
vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({ auth: { name: "the auth client" } })),
}));

const CONFIG = { supabase_url: "https://project.supabase.example", supabase_publishable_key: "sb_publishable_x" };

async function freshModule() {
  vi.resetModules();
  return import("./supabase");
}

beforeEach(() => vi.mocked(createClient).mockClear());

test("one Auth client, made from /api/config with only the publishable key", async () => {
  const calls = mockApi({ "GET /api/config": () => CONFIG });
  const { authClient } = await freshModule();

  const [first, second] = await Promise.all([authClient(), authClient()]);

  expect(first).toBe(second);
  expect(first).toEqual({ name: "the auth client" });
  expect(calls.map((call) => call.path)).toEqual(["/api/config"]);
  expect(createClient).toHaveBeenCalledTimes(1);
  expect(createClient).toHaveBeenCalledWith(
    CONFIG.supabase_url,
    CONFIG.supabase_publishable_key,
    expect.objectContaining({
      auth: expect.objectContaining({ persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }),
    }),
  );
});

test("if the config can't be loaded, the next call tries again", async () => {
  let up = false;
  mockApi({ "GET /api/config": () => (up ? CONFIG : new Response(null, { status: 502 })) });
  const { authClient } = await freshModule();

  await expect(authClient()).rejects.toThrow("502");
  up = true;
  await expect(authClient()).resolves.toEqual({ name: "the auth client" });
});
