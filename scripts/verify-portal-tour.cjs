// Run with node --import tsx --test scripts/verify-portal-tour.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createClient } = require("@supabase/supabase-js");
const { tourSteps } = require("../app/_components/tour/steps.ts");
const { firstVisit, claimTour } = require("../app/_components/tour/progress.ts");

const origin = "https://portal.invalid";
const user = { id: crypto.randomUUID(), email: "student@example.invalid" };
const records = [];
let viewer = user;
let unavailable = false;

// Exercise the actual handler and PostgREST query builder with in-memory rows.
async function rest(url, init) {
  const { pathname, searchParams: params } = new URL(url);
  const table = pathname.split("/").at(-1);
  if (unavailable) return Response.json({ message: "Offline" }, { status: 503 });
  if (init.method === "POST") {
    assert.equal(table, "user_progress");
    assert.equal(params.get("on_conflict"), "user_id,product,key");
    assert.match(new Headers(init.headers).get("prefer"), /resolution=ignore-duplicates/);
    const row = JSON.parse(init.body);
    assert.equal(row.user_id, viewer.id);
    assert.equal(row.product, "portal-tour");
    assert.deepEqual(row.data, { seen: true });
    const duplicate = records.some(r => r.user_id === row.user_id && r.key === row.key);
    if (!duplicate) records.push({ table, ...row });
    return Response.json(duplicate ? [] : [{ key: row.key }]);
  }
  assert.equal(init.method, "GET");
  assert.equal(params.get("user_id"), "eq." + viewer.id);
  const data = records.filter(row => {
    if (table !== row.table || viewer.id !== row.user_id) return false;
    for (const key of ["product", "key"]) {
      if (params.has(key) && params.get(key) !== "eq." + row[key]) return false;
    }
    if (table !== "practice_test_attempts") return true;
    const filters = params.get("or") || params.get("test_id");
    return [...filters.matchAll(/like\.([\w-]+)[%*]/g)].some(match => row.test_id.startsWith(match[1]));
  });
  return Response.json(data);
}

const client = createClient(origin, "test", { global: { fetch: rest } });
const path = require.resolve("../lib/supabase/server.ts");
require.cache[path] = { id: path, loaded: true, exports: {
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: viewer } }) },
    from: client.from.bind(client),
  }),
} };
const route = require("../app/api/portal-tour/route.ts");
const get = exam => route.GET(new Request(origin + "/api/portal-tour?exam=" + exam));
const put = (exam, expectedUserId = user.id, requestOrigin = origin) =>
  route.PUT(new Request(origin + "/api/portal-tour", {
    method: "PUT", headers: { Origin: requestOrigin }, body: JSON.stringify({ exam, expectedUserId }),
  }));

test("validate sign-in, exam, origin and expected account", async () => {
  viewer = null;
  assert.equal((await get("esat")).status, 401);
  assert.equal((await put("esat")).status, 401);
  viewer = user;
  assert.equal((await get("other")).status, 400);
  assert.equal((await put("esat", user.id, "https://different.invalid")).status, 403);
  assert.equal((await put("tmua", crypto.randomUUID())).status, 409);
  assert.equal(records.length, 0);
});

test("an impression is final, including simultaneous tabs and leaving before Next", async () => {
  const response = await get("esat");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { viewerId: user.id, seen: false });
  assert.equal(records.length, 0);
  const results = await Promise.all([put("esat"), put("esat")]);
  const shown = await Promise.all(results.map(async r => (await r.json()).show));
  assert.deepEqual(shown.sort(), [false, true]);
  assert.equal(records.length, 1);
  assert.equal((await (await get("esat")).json()).seen, true);
  assert.equal((await (await get("tmua")).json()).seen, false);
  viewer = { ...user, id: crypto.randomUUID() };
  assert.equal((await (await get("esat")).json()).seen, false);
  viewer = user;
});

test("existing activity only suppresses the relevant exam", async () => {
  for (const [exam, test_id] of [["tmua", "full-1"], ["tmua", "p1-mock-2"], ["tmua", "p2-mock-3"],
    ["tmua", "tmua-test"], ["esat", "esat-mock"], ["neither", "sat-mock"], ["tmua"], ["esat"]]) {
    viewer = { ...user, id: crypto.randomUUID() };
    records.push({ user_id: viewer.id, ...(test_id
      ? { table: "practice_test_attempts", test_id }
      : { table: "qb_progress", product: exam + "-question-bank" }) });
    for (const programme of ["esat", "tmua"]) {
      assert.equal((await (await get(programme)).json()).seen, exam === programme, programme + " - " + (test_id || exam));
    }
  }
  viewer = user;
  unavailable = true;
  assert.equal((await get("tmua")).status, 503);
  unavailable = false;
});

test("a dropped write cannot prompt a second showing on this device", async t => {
  const storage = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true,
    value: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  t.mock.method(globalThis, "fetch", async (_, init) => init.method === "PUT"
    ? Response.json({}, { status: 503 }) : Response.json({ viewerId: user.id, seen: false }));
  assert.equal(await firstVisit("tmua", user.id), true);
  assert.equal(await claimTour("tmua", user.id), true);
  assert.equal(await firstVisit("tmua", user.id), false);
  assert.equal(await firstVisit("esat", user.id), true);
  assert.equal(await firstVisit("esat", crypto.randomUUID()), false);
});

test("each tour fits the step limit and respects product access", () => {
  for (const exam of ["tmua", "esat"]) {
    const full = tourSteps(exam, true, true);
    assert.ok(full.length <= 12);
    assert.equal(full.at(-1).scene, "feedback");
    for (const scene of ["filters", "tools", "working", "photo"]) assert.ok(full.some(s => s.scene === scene));
    assert.ok(full.some(s => s.target === "[data-tour-test]"));
    assert.ok(full.some(s => s.section === "resources"));
    assert.ok(tourSteps(exam, false, true).every(s => s.section !== "bank"));
    assert.ok(tourSteps(exam, true, false).every(s => s.section !== "practice"));
  }
});
