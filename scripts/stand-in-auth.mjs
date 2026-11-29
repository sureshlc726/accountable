#!/usr/bin/env node
// A stand-in for Supabase Auth, on this computer (R-RUN-15).
//
// It answers the few Supabase Auth routes the app uses, with Supabase's response and
// error shapes: signing in with a password, renewing a session, signing out, the
// user, and the public keys. Its tokens are signed like Supabase's (ES256), so the
// backend checks them with the same code. It knows a few made-up people, printed at
// start. Used by `npm run dev:local-auth`, ui-check and the end-to-end tests; it
// isn't part of the app.
//
//   node scripts/stand-in-auth.mjs [--port 5300]
//
// For tests, POST /stand-in/refresh with {"fail": true} makes renewing a session fail.
// Plain Node only: no dependencies.
import { createHash, generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

export const STAND_IN_PORT = 5300;
const TOKEN_LIFETIME_SECONDS = 3600;

/** Made-up people with made-up passwords. One has no display name, so the app shows their email. */
export const PEOPLE = [
  {
    id: "7f1c2b9a-0001-4c1e-9a11-000000000001",
    email: "ana@example.com",
    password: "stand-in-ana",
    displayName: "Ana Ruiz",
  },
  {
    id: "7f1c2b9a-0002-4c1e-9a11-000000000002",
    email: "ben@example.com",
    password: "stand-in-ben",
    displayName: "Ben Ode",
  },
  {
    id: "7f1c2b9a-0003-4c1e-9a11-000000000003",
    email: "casey@example.com",
    password: "stand-in-casey",
    displayName: null,
  },
];

const base64url = (input) => Buffer.from(input).toString("base64url");

function makeSigner() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" });
  const kid = createHash("sha256").update(JSON.stringify(jwk)).digest("hex").slice(0, 16);
  return {
    jwks: { keys: [{ ...jwk, kid, alg: "ES256", use: "sig", key_ops: ["verify"] }] },
    sign(claims) {
      const header = base64url(JSON.stringify({ alg: "ES256", typ: "JWT", kid }));
      const payload = base64url(JSON.stringify(claims));
      const signature = sign("sha256", Buffer.from(`${header}.${payload}`), {
        key: privateKey,
        dsaEncoding: "ieee-p1363",
      });
      return `${header}.${payload}.${signature.toString("base64url")}`;
    },
  };
}

function userJson(person, now) {
  const at = new Date(now * 1000).toISOString();
  return {
    id: person.id,
    aud: "authenticated",
    role: "authenticated",
    email: person.email,
    email_confirmed_at: at,
    phone: "",
    confirmed_at: at,
    last_sign_in_at: at,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: person.displayName ? { display_name: person.displayName } : {},
    identities: [],
    created_at: at,
    updated_at: at,
    is_anonymous: false,
  };
}

export function startStandIn({ port = STAND_IN_PORT, host = "127.0.0.1" } = {}) {
  const baseUrl = `http://${host}:${port}`;
  const issuer = `${baseUrl}/auth/v1`;
  const signer = makeSigner();
  const refreshTokens = new Map(); // refresh token -> person id
  const accessTokens = new Map(); // access token -> person id
  let refreshFails = false;

  function session(person) {
    const now = Math.floor(Date.now() / 1000);
    const sessionId = randomUUID();
    const accessToken = signer.sign({
      sub: person.id,
      email: person.email,
      phone: "",
      aud: "authenticated",
      iss: issuer,
      role: "authenticated",
      iat: now,
      exp: now + TOKEN_LIFETIME_SECONDS,
      aal: "aal1",
      amr: [{ method: "password", timestamp: now }],
      session_id: sessionId,
      is_anonymous: false,
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: person.displayName ? { display_name: person.displayName } : {},
    });
    const refreshToken = randomBytes(16).toString("hex");
    refreshTokens.set(refreshToken, person.id);
    accessTokens.set(accessToken, person.id);
    return {
      access_token: accessToken,
      token_type: "bearer",
      expires_in: TOKEN_LIFETIME_SECONDS,
      expires_at: now + TOKEN_LIFETIME_SECONDS,
      refresh_token: refreshToken,
      user: userJson(person, now),
    };
  }

  const byId = (id) => PEOPLE.find((person) => person.id === id);
  const error = (status, errorCode, msg) => ({ status, body: { code: status, error_code: errorCode, msg } });

  function signInWithPassword({ email, password } = {}) {
    const person = PEOPLE.find((p) => p.email === String(email ?? "").toLowerCase());
    if (!person || person.password !== password) return error(400, "invalid_credentials", "Invalid login credentials");
    return { status: 200, body: session(person) };
  }

  function refresh({ refresh_token: token } = {}) {
    if (refreshFails) return error(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
    const person = byId(refreshTokens.get(token));
    if (!person) return error(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
    return { status: 200, body: session(person) };
  }

  function personFromBearer(request) {
    const token = (request.headers.authorization ?? "").replace(/^Bearer /i, "");
    return byId(accessTokens.get(token));
  }

  function route(request, body) {
    const url = new URL(request.url ?? "/", baseUrl);
    const key = `${request.method} ${url.pathname}`;
    if (key === "GET /auth/v1/.well-known/jwks.json") return { status: 200, body: signer.jwks };
    if (key === "POST /auth/v1/token") {
      const grant = url.searchParams.get("grant_type");
      if (grant === "password") return signInWithPassword(body);
      if (grant === "refresh_token") return refresh(body);
      return error(400, "validation_failed", "unsupported_grant_type");
    }
    if (key === "GET /auth/v1/user") {
      const person = personFromBearer(request);
      if (!person) return error(403, "bad_jwt", "invalid JWT: unable to parse or verify signature");
      return { status: 200, body: userJson(person, Math.floor(Date.now() / 1000)) };
    }
    if (key === "POST /auth/v1/logout") {
      accessTokens.delete((request.headers.authorization ?? "").replace(/^Bearer /i, ""));
      return { status: 204 };
    }
    if (key === "POST /stand-in/refresh") {
      refreshFails = Boolean(body?.fail);
      return { status: 200, body: { refresh_fails: refreshFails } };
    }
    return error(404, "not_found", "Not found");
  }

  const server = createServer((request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader(
      "Access-Control-Allow-Headers",
      "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    );
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    if (request.method === "OPTIONS") {
      response.writeHead(204).end();
      return;
    }
    let raw = "";
    request.on("data", (chunk) => (raw += chunk));
    request.on("end", () => {
      let body = {};
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        body = {};
      }
      const { status, body: payload } = route(request, body);
      if (payload === undefined) {
        response.writeHead(status).end();
        return;
      }
      response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(payload));
    });
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve({ url: baseUrl, close: () => new Promise((done) => server.close(done)) }));
  });
}

export function describePeople() {
  return PEOPLE.map(
    (person) =>
      `  ${person.email.padEnd(20)} password ${person.password.padEnd(16)} ${person.displayName ?? "(no display name)"}`,
  ).join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const portArg = process.argv.indexOf("--port");
  const port = portArg > 0 ? Number(process.argv[portArg + 1]) : STAND_IN_PORT;
  const { url } = await startStandIn({ port });
  console.log(`Stand-in for Supabase Auth at ${url}. Made-up people you can sign in as:\n${describePeople()}`);
}
