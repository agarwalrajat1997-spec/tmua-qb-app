import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createPhoneUpload, finishPhoneUpload, phonePadKey, phoneTokenHash, phoneUploadStatus, readPhoneUpload, receivePhoneUpload, validatePhoneImage } from "./phone-uploads";
import { StudioError } from "./http";

const alice = "00000000-0000-4000-8000-000000000001";
const bob = "00000000-0000-4000-8000-000000000002";
const pad = `user:${alice}:practice:tmua:q1:pad:one`;
async function photo(color = "white") {
  return "data:image/jpeg;base64," + (await sharp({ create: { width: 24, height: 32, channels: 3, background: color } }).jpeg().toBuffer()).toString("base64");
}
// Execute the service's actual predicates/mutations, including atomic state filters.
function database() {
  const rows: Record<string, unknown>[] = [];
  const db = { from(table: string) {
    assert.equal(table, "tmua_studio_phone_uploads");
    let action = "read", data: Record<string, unknown> = {}, fields = "*", head = false;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    const query = {
      select(value: string, options?: { head?: boolean }) { fields = value; head = !!options?.head; return query; },
      eq(key: string, value: unknown) { filters.push((r) => r[key] === value); return query; },
      neq(key: string, value: unknown) { filters.push((r) => r[key] !== value); return query; },
      gt(key: string, value: string) { filters.push((r) => String(r[key]) > value); return query; },
      lte(key: string, value: string) { filters.push((r) => String(r[key]) <= value); return query; },
      delete() { action = "delete"; return query; },
      update(value: Record<string, unknown>) { action = "update"; data = value; return query; },
      upsert(value: Record<string, unknown>) { action = "upsert"; data = value; return query; },
      maybeSingle() { return query; },
      async retry() {
        let found = rows.filter((r) => filters.every((f) => f(r)));
        if (action === "upsert") {
          const row = rows.find((r) => r.user_id === data.user_id && r.pad_key === data.pad_key);
          if (row) Object.assign(row, data); else rows.push({ ...data });
          found = [];
        } else if (action === "delete") {
          for (const row of found) rows.splice(rows.indexOf(row), 1);
        } else if (action === "update") for (const row of found) Object.assign(row, data);
        return { error: null, count: found.length, data: head || !found[0] ? null : Object.fromEntries(fields.split(",").map((key) => [key, found[0][key]])) };
      },
    };
    return query;
  } } as unknown as SupabaseClient;
  return { db, rows };
}
const isStatus = (status: number) => (e: unknown) => e instanceof StudioError && e.status === status;

test("QR only grants one image; desktop ownership and receipt cleanup are enforced", async () => {
  const { db, rows } = database();
  const session = await createPhoneUpload(db, alice, pad);
  assert.equal(session.token.length, 43);
  assert.notEqual(rows[0].token_hash, session.token);
  assert.ok(Date.parse(session.expiresAt) - Date.now() <= 900_000);
  assert.deepEqual(Object.keys(await phoneUploadStatus(db, session.token)).sort(), ["expiresAt", "state"]);
  await assert.rejects(readPhoneUpload(db, bob, session.id), isStatus(410));
  const image = await photo();
  assert.equal((await receivePhoneUpload(db, session.token, image)).state, "uploaded");
  assert.match((await readPhoneUpload(db, alice, session.id)).image, /^data:image\/jpeg;base64,/);
  assert.equal((await receivePhoneUpload(db, session.token, image)).state, "uploaded");
  await assert.rejects(receivePhoneUpload(db, session.token, await photo("black")), isStatus(409));
  await assert.rejects(finishPhoneUpload(db, bob, session.id), isStatus(410));
  await finishPhoneUpload(db, alice, session.id);
  assert.equal(rows[0].image, null);
  assert.equal((await phoneUploadStatus(db, session.token)).state, "received");
  assert.equal((await receivePhoneUpload(db, session.token, image)).state, "received");
  await finishPhoneUpload(db, alice, session.id); // Retry of lost acknowledgement.
});
test("expiry, cancellation, QR replacement and pad ownership revoke access", async () => {
  const { db, rows } = database();
  await assert.rejects(createPhoneUpload(db, bob, pad), isStatus(403));
  assert.throws(() => phonePadKey(`user:${alice}x:pad`, alice), isStatus(403));
  const old = await createPhoneUpload(db, alice, pad);
  const next = await createPhoneUpload(db, alice, pad);
  assert.equal(rows.length, 1);
  await assert.rejects(phoneUploadStatus(db, old.token), isStatus(410));
  await assert.rejects(readPhoneUpload(db, alice, old.id), isStatus(410));
  rows[0].expires_at = new Date(Date.now() - 1).toISOString();
  await assert.rejects(phoneUploadStatus(db, next.token), isStatus(410));
  await assert.rejects(receivePhoneUpload(db, next.token, await photo()), isStatus(410));
  const renewed = await createPhoneUpload(db, alice, pad);
  await finishPhoneUpload(db, bob, renewed.id, true);
  assert.equal(rows.length, 1);
  await finishPhoneUpload(db, alice, renewed.id, true);
  await assert.rejects(phoneUploadStatus(db, renewed.token), isStatus(410));
});
test("simultaneous phone submissions cannot overwrite one another", async () => {
  const { db } = database();
  const session = await createPhoneUpload(db, alice, pad);
  const results = await Promise.allSettled([
    receivePhoneUpload(db, session.token, await photo("white")),
    receivePhoneUpload(db, session.token, await photo("black")),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.filter((r) => r.status === "rejected").length, 1);
});
test("photos must decode, fit pixel/byte limits and be JPEG; tokens have full entropy", async () => {
  for (const token of [null, "", "a".repeat(42), "a".repeat(44), "!".repeat(43)]) assert.throws(() => phoneTokenHash(token), isStatus(410));
  for (const input of ["data:image/svg+xml;base64,PHN2Zz4=", "https://other.example/photo.jpg", "data:image/jpeg;base64," + "a".repeat(3_333_400)]) await assert.rejects(validatePhoneImage(input), isStatus(413));
  await assert.rejects(validatePhoneImage("data:image/jpeg;base64,aGVsbG8="), isStatus(400));
  const huge = await sharp({ create: { width: 1601, height: 2, channels: 3, background: "white" } }).jpeg().toBuffer();
  await assert.rejects(validatePhoneImage(`data:image/jpeg;base64,${huge.toString("base64")}`), isStatus(400));
  const clean = await validatePhoneImage(await photo());
  const metadata = await sharp(Buffer.from(clean.image.slice(23), "base64")).metadata();
  assert.equal(metadata.width, 24); assert.equal(metadata.height, 32); assert.equal(metadata.exif, undefined);
});
test("camera photos retain the working but lose metadata on both exam pads", async () => {
  const { db } = database();
  const prefix = "data:image/jpeg;base64,";
  const source = await sharp({create: {width: 1200, height: 1600, channels: 3, background: "white"}})
    .composite([{input: Buffer.from('<svg width="1200" height="1600"><path d="M120 240H920M520 80V400" stroke="black" stroke-width="25"/></svg>')}])
    .withExif({IFD0: {Artist: "Private camera metadata"}}).jpeg({quality: 86}).toBuffer();
  assert.ok((await sharp(source).metadata()).exif);
  const image = prefix + source.toString("base64");
  for (const exam of ["tmua", "esat"]) {
    const session = await createPhoneUpload(db, alice, `user:${alice}:practice:${exam}:q1@1:pad:one`);
    assert.equal((await receivePhoneUpload(db, session.token, image)).state, "uploaded");
    const saved = await readPhoneUpload(db, alice, session.id);
    const bytes = Buffer.from(saved.image.slice(prefix.length), "base64");
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.format, "jpeg");
    assert.deepEqual([meta.width, meta.height], [1200, 1600]);
    assert.equal(meta.exif, undefined);
    assert.equal(meta.icc, undefined);
    assert.ok(!bytes.includes("Private camera metadata"));
    const pixels = await sharp(bytes).greyscale().raw().toBuffer();
    assert.ok(pixels[240 * 1200 + 520] < 20 && pixels[900 * 1200 + 520] > 235);
    await finishPhoneUpload(db, alice, session.id);
    assert.equal((await readPhoneUpload(db, alice, session.id)).image, undefined);
  }
});
test("damaged and disguised files leave the QR available for a valid retry", async () => {
  const { db, rows } = database();
  const session = await createPhoneUpload(db, alice, pad);
  const prefix = "data:image/jpeg;base64,";
  const valid = await photo();
  const raw = Buffer.from(valid.slice(prefix.length), "base64");
  const png = await sharp(raw).png().toBuffer();
  for (const file of [raw.subarray(0,-2), png, Buffer.from([255,216,0,0,255,217])]) {
    await assert.rejects(receivePhoneUpload(db, session.token, prefix + file.toString("base64")), isStatus(400));
    assert.equal(rows[0].state, "waiting");
    assert.equal(rows[0].image, null);
  }
  assert.equal((await receivePhoneUpload(db, session.token, valid)).state, "uploaded");
  assert.equal(rows[0].image_hash, createHash("sha256").update(raw).digest("hex"));
});
test("live sessions are bounded per account while the same pad can regenerate", async () => {
  const { db } = database();
  for (let i = 0; i < 10; i++) await createPhoneUpload(db, alice, `${pad}${i}`);
  await assert.rejects(createPhoneUpload(db, alice, `${pad}extra`), isStatus(429));
  await createPhoneUpload(db, alice, `${pad}0`);
});
