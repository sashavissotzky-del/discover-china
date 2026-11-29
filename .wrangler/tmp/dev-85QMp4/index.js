var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.ts
var SYNC_KEYS = /* @__PURE__ */ new Set(["dc-trip", "dc-len", "dc-book", "dc-cost", "dc-prep", "dc-bk-order"]);
var MAX_VALUE = 1e5;
var SESSION_DAYS = 180;
var COOKIE = "dc_sid";
var OAUTH_COOKIE = "dc_oauth";
var SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT, name TEXT, picture TEXT, created INTEGER, last_login INTEGER)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created INTEGER, expires INTEGER)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS state (user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT, t INTEGER NOT NULL, PRIMARY KEY (user_id, key))`
];
var schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  schemaReady = true;
}
__name(ensureSchema, "ensureSchema");
var json = /* @__PURE__ */ __name((data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } }), "json");
function cookies(req) {
  const out = {};
  for (const part of (req.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
__name(cookies, "cookies");
function setCookie(name, value, maxAge, secure) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}
__name(setCookie, "setCookie");
function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(randomToken, "randomToken");
async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
function safeReturn(p) {
  return p && p.startsWith("/") && !p.startsWith("//") && !p.includes("\\") ? p : "/";
}
__name(safeReturn, "safeReturn");
function sameOrigin(req, url) {
  const o = req.headers.get("origin");
  return req.headers.get("x-dc") === "1" && (!o || o === url.origin);
}
__name(sameOrigin, "sameOrigin");
async function currentUser(req, env) {
  const token = cookies(req)[COOKIE];
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.picture FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?`
  ).bind(await sha256(token), Date.now()).first();
  return row || null;
}
__name(currentUser, "currentUser");
async function startSession(env, userId, secure) {
  const token = randomToken();
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO sessions (token_hash, user_id, created, expires) VALUES (?, ?, ?, ?)`).bind(await sha256(token), userId, now, now + SESSION_DAYS * 864e5).run();
  return setCookie(COOKIE, token, SESSION_DAYS * 86400, secure);
}
__name(startSession, "startSession");
async function upsertUser(env, u) {
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, picture, created, last_login) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture, last_login = excluded.last_login`
  ).bind(u.id, u.email, u.name, u.picture, now, now).run();
}
__name(upsertUser, "upsertUser");
function googleStart(req, url, env) {
  if (!env.GOOGLE_CLIENT_ID) return json({ error: "sign-in is not set up yet" }, 503);
  const state = randomToken(16);
  const ret = safeReturn(url.searchParams.get("return"));
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/api/auth/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account"
  });
  return new Response(null, {
    status: 302,
    headers: {
      location: `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
      "set-cookie": setCookie(OAUTH_COOKIE, `${state}|${ret}`, 600, url.protocol === "https:")
    }
  });
}
__name(googleStart, "googleStart");
function decodeJwtPayload(jwt) {
  const p = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(p + "=".repeat((4 - p.length % 4) % 4));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
}
__name(decodeJwtPayload, "decodeJwtPayload");
async function googleCallback(req, url, env) {
  const secure = url.protocol === "https:";
  const [state, ret] = (cookies(req)[OAUTH_COOKIE] || "").split("|");
  const back = /* @__PURE__ */ __name((q) => new Response(null, { status: 302, headers: { location: `${safeReturn(ret)}${q}`, "set-cookie": setCookie(OAUTH_COOKIE, "", 0, secure) } }), "back");
  if (!state || state !== url.searchParams.get("state")) return back("#signin-failed");
  const code = url.searchParams.get("code");
  if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return back("#signin-failed");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${url.origin}/api/auth/callback`, grant_type: "authorization_code" })
  });
  if (!r.ok) return back("#signin-failed");
  const tok = await r.json();
  if (!tok.id_token) return back("#signin-failed");
  const c = decodeJwtPayload(tok.id_token);
  const okIss = c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com";
  if (!okIss || c.aud !== env.GOOGLE_CLIENT_ID || !c.sub || c.exp * 1e3 < Date.now()) return back("#signin-failed");
  await ensureSchema(env.DB);
  await upsertUser(env, { id: `g:${c.sub}`, email: c.email || "", name: c.name || c.email || "", picture: c.picture || "" });
  const sid = await startSession(env, `g:${c.sub}`, secure);
  const h = new Headers({ location: `${safeReturn(ret)}#signed-in` });
  h.append("set-cookie", sid);
  h.append("set-cookie", setCookie(OAUTH_COOKIE, "", 0, secure));
  return new Response(null, { status: 302, headers: h });
}
__name(googleCallback, "googleCallback");
async function api(req, url, env) {
  const path = url.pathname;
  const secure = url.protocol === "https:";
  if (path === "/api/auth/google" && req.method === "GET") return googleStart(req, url, env);
  if (path === "/api/auth/callback" && req.method === "GET") return googleCallback(req, url, env);
  await ensureSchema(env.DB);
  if (path === "/api/dev-login" && env.DEV_LOGIN === "1") {
    const id = `dev:${url.searchParams.get("u") || "tester"}`;
    await upsertUser(env, { id, email: `${id.slice(4)}@example.test`, name: `Test ${id.slice(4)}`, picture: "" });
    const h = new Headers({ location: `${safeReturn(url.searchParams.get("return"))}#signed-in` });
    h.append("set-cookie", await startSession(env, id, secure));
    return new Response(null, { status: 302, headers: h });
  }
  if (path === "/api/me" && req.method === "GET") {
    const u = await currentUser(req, env);
    return json({ user: u ? { name: u.name, email: u.email, picture: u.picture } : null, signInReady: !!env.GOOGLE_CLIENT_ID });
  }
  if (path === "/api/logout" && req.method === "POST") {
    if (!sameOrigin(req, url)) return json({ error: "forbidden" }, 403);
    const token = cookies(req)[COOKIE];
    if (token) await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(await sha256(token)).run();
    return json({ ok: true }, 200, { "set-cookie": setCookie(COOKIE, "", 0, secure) });
  }
  const user = await currentUser(req, env);
  if (!user) return json({ error: "signed out" }, 401);
  if (path === "/api/state" && req.method === "GET") {
    const { results } = await env.DB.prepare(`SELECT key, value, t FROM state WHERE user_id = ?`).bind(user.id).all();
    return json({ data: Object.fromEntries(results.map((r) => [r.key, { v: r.value, t: r.t }])) });
  }
  if (path === "/api/state" && req.method === "PUT") {
    if (!sameOrigin(req, url)) return json({ error: "forbidden" }, 403);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "bad json" }, 400);
    }
    const entries = Object.entries(body.data || {}).filter(([k, e]) => SYNC_KEYS.has(k) && e && Number.isFinite(e.t) && e.t > 0 && e.t <= Date.now() + 864e5 && (e.v === null || typeof e.v === "string" && e.v.length <= MAX_VALUE));
    if (!entries.length) return json({ ok: true, saved: 0 });
    await env.DB.batch(entries.map(([k, e]) => env.DB.prepare(
      `INSERT INTO state (user_id, key, value, t) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, t = excluded.t WHERE excluded.t > state.t`
    ).bind(user.id, k, e.v, Math.floor(e.t))));
    return json({ ok: true, saved: entries.length });
  }
  if (path === "/api/account" && req.method === "DELETE") {
    if (!sameOrigin(req, url)) return json({ error: "forbidden" }, 403);
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM state WHERE user_id = ?`).bind(user.id),
      env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(user.id),
      env.DB.prepare(`DELETE FROM users WHERE id = ?`).bind(user.id)
    ]);
    return json({ ok: true }, 200, { "set-cookie": setCookie(COOKIE, "", 0, secure) });
  }
  return json({ error: "not found" }, 404);
}
__name(api, "api");
var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await api(req, url, env);
      } catch (e) {
        console.error(e);
        return json({ error: "server error" }, 500);
      }
    }
    return env.ASSETS.fetch(req);
  }
};

// ../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-4Anhzg/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-4Anhzg/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
