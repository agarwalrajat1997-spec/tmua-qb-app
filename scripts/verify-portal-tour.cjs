// Run with node --import tsx --test scripts/verify-portal-tour.cjs
// Exercise the real route, query conditions and progress client without live accounts.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { tourSteps } = require("../app/_components/tour/steps.ts");
const { needsTour, skipTour } = require("../app/_components/tour/progress.ts");
const { tourEntry, returnAfterTour } = require("../lib/portal-tour-entry.ts");
const origin = "https://portal.invalid";
const user = { id: crypto.randomUUID(), email: "student@example.invalid" };
let viewer = user, unavailable = false;
const rows = { user_progress: [], qb_progress: [], practice_test_attempts: [], student_access: [] };
const receipt = row => row.product === "portal-tour" && row.key.endsWith("-v2");
function access(exam, trial = false, recent = false) {
  return {
    email: user.email, product: exam + "-question-bank", approved: true,
    access_source: trial ? exam + "_free_trial" : "paid",
    created_at: recent ? "2026-12-18T00:00:00Z" : "2026-09-10T00:00:00Z",
  };
}
function from(table) {
  let matches = rows[table].slice(), single = false, write = null;
  const filter = predicate => { matches = matches.filter(predicate); return q; };
  const q = {
    select: () => q,
    eq: (key, value) => filter(r => r[key] === value),
    ilike: (key, value) => q.eq(key, value),
    in: (key, values) => filter(r => values.includes(r[key])),
    match: terms => filter(r => Object.keys(terms).every(k => r[k] === terms[k])),
    like: (key, pattern) => filter(r => r[key].startsWith(pattern.slice(0, -1))),
    or: terms => table === "student_access"
      ? filter(r => !r.expires_at || Date.parse(r.expires_at) > Date.now())
      : filter(r => terms.split(",").some(t => r.test_id.startsWith(t.split(".")[2].slice(0, -1)))),
    limit(n) { matches = matches.slice(0, n); return q; },
    single() { single = true; return q; }, maybeSingle() { return q.single(); },
    upsert(row, options) {
      assert.equal(table, "user_progress");
      assert.equal(options.onConflict, "user_id,product,key");
      assert.equal(row.user_id, viewer.id);
      assert.ok(receipt(row));
      assert.deepEqual(row.data, { completed: true, action: "skip" });
      write = row;
      return q;
    },
    async retry(enabled) {
      assert.equal(enabled, false);
      if (unavailable) return { error: new Error("offline") };
      if (write) {
        const previous = rows[table].find(r => r.user_id === write.user_id && r.product === write.product && r.key === write.key);
        if (previous) Object.assign(previous, write);
        else rows[table].push(write);
        matches = [write];
      }
      return { data: single ? matches[0] || null : matches, error: null };
    },
  };
  return q;
}
const path = require.resolve("../lib/supabase/server.ts");
require.cache[path] = { id: path, loaded: true, exports: {
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: viewer } }) }, from,
  }),
} };
const route = require("../app/api/portal-tour/route.ts");
const get = exam => route.GET(new Request(origin + "/api/portal-tour?exam=" + exam));
const put = (exam, expectedUserId = user.id, requestOrigin = origin, action = "skip") =>
  route.PUT(new Request(origin + "/api/portal-tour", {
    method: "PUT", headers: { Origin: requestOrigin }, body: JSON.stringify({ exam, expectedUserId, action }),
  }));
const required = async exam => (await (await get(exam)).json()).required;

test("validate sign-in, active access, action, exam, origin and expected account", async () => {
  viewer = null;
  assert.equal((await get("esat")).status, 401);
  assert.equal((await put("esat")).status, 401);
  viewer = user;
  assert.equal((await get("other")).status, 400);
  assert.equal((await put("esat", user.id, "https://different.invalid")).status, 403);
  assert.equal((await put("tmua", crypto.randomUUID())).status, 409);
  assert.equal((await put("tmua", user.id, origin, "finish")).status, 400);
  rows.student_access = [{ ...access("tmua",true), expires_at:"2022-01-01" }];
  assert.equal((await put("tmua")).status, 403);
  assert.equal(rows.user_progress.length, 0);
});

test("opening and refreshing don't dismiss, Skip persists per exam, account and device", async () => {
  rows.student_access = [access("tmua"), access("esat",true)];
  rows.user_progress.push({ product:"portal-tour",key:"esat-v1",user_id:user.id,data:{seen:true} });
  const response = await get("esat");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal((await response.json()).required, true);
  assert.equal(await required("esat"), true);
  assert.equal(rows.user_progress.filter(receipt).length, 0);
  const results = await Promise.all([put("esat"), put("esat")]);
  for(const r of results) assert.deepEqual(await r.json(), {viewerId:user.id, completed:true, required:false});
  assert.equal(rows.user_progress.filter(receipt).length, 1);
  assert.equal(await required("esat"), false);
  assert.equal(await required("tmua"), true);
  viewer = { ...user, id: crypto.randomUUID() };
  assert.equal(await required("esat"), true);
  viewer = user;
});

test("returning students, new registrations and active trials use the right exam", async () => {
  for(const exam of ["tmua","esat"]) {
    const other = exam === "tmua" ? "esat":"tmua";
    for(const test_id of (exam === "tmua" ? ["tmua-january-2027","p1-mock-01","p2-mock-01","full-01",null] : ["esat-01",null])) {
      viewer = { ...user, id: crypto.randomUUID() };
      rows.student_access = [access(exam),access(other)];
      rows.qb_progress.push({user_id:viewer.id,product:exam+"-question-bank",status:"seen"});
      assert.equal(await required(exam),true);
      if(test_id) rows.practice_test_attempts.push({user_id:viewer.id,test_id});
      else rows.qb_progress.push({user_id:viewer.id,product:exam+"-question-bank",status:"correct"});
      assert.equal(await required(exam),false);
      assert.equal(await required(other),true);
      rows.student_access = [access(exam,true)];
      assert.equal(await required(exam),true);
      rows.student_access = [access(exam,false,true)];
      assert.equal(await required(exam),true);
    }
  }
  viewer = user;
});

test("a dropped save or another account never creates a local bypass", async t => {
  rows.student_access = [access("tmua")];
  t.mock.method(globalThis,"fetch", async (url,init) => init.method === "PUT"
    ? put("tmua", JSON.parse(init.body).expectedUserId,origin,JSON.parse(init.body).action)
    : get(new URL(url,origin).searchParams.get("exam")));
  const signal = new AbortController().signal;
  await assert.rejects(needsTour("tmua",crypto.randomUUID(),signal));
  assert.equal(await needsTour("tmua",user.id,signal),true);
  unavailable = true;
  await assert.rejects(needsTour("tmua",user.id,signal));
  await assert.rejects(skipTour("tmua",user.id));
  unavailable = false;
  assert.equal(await needsTour("tmua",user.id,signal),true);
  await skipTour("tmua",user.id);
  assert.equal(await needsTour("tmua",user.id,signal),false);
});

test("tour steps respect products and only resume local student pages", () => {
  for (const exam of ["tmua", "esat"]) {
    const full = tourSteps(exam, true, true);
    assert.equal(full.length, 11);
    assert.equal(full.at(-1).scene, "feedback");
    for (const scene of ["filters", "tools", "working", "photo"]) assert.ok(full.some(s => s.scene === scene));
    assert.ok(full.some(s => s.target === "[data-tour-test]"));
    assert.ok(full.some(s => s.section === "resources"));
    assert.ok(tourSteps(exam, false, true).every(s => s.section !== "bank"));
    assert.ok(tourSteps(exam, true, false).every(s => s.section !== "practice"));
    const base = exam === "tmua" ? "/practice-tests" : "/esat-practice-tests";
    for (const page of [base+"/tests/abc/reviewed.html?edition=prior",base+"/papers/sample.pdf","/"+exam+"-question-bank?qid=A"]) {
      const link = "?afterTour="+encodeURIComponent(page);
      assert.equal(returnAfterTour(exam,link),page);
      assert.equal(returnAfterTour(exam==="tmua"?"esat":"tmua",link),null);
    }
    for(const safe of [base+"/solutions/book.pdf",base+"/tests/abc/plot.svg","/"+exam+"-question-bank/studio"]) assert.equal(tourEntry(safe),null);
  }
  for (const bad of ["//evil.invalid", "/login", "/dashboard", "/esat-question-bank/../api/logout", "/\\evil.invalid"]) {
    assert.equal(returnAfterTour("esat","?afterTour="+encodeURIComponent(bad)),null);
  }
});
