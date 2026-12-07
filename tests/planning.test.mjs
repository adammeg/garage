import { calendarMonth } from "../src/lib/calendar-month.ts";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { appointmentSlots, canReserveDate, garageLocalTime, nextDay, overlappingStarts } from "../src/lib/appointment-times.ts";
import { decryptBotToken, encryptBotToken, sendPlanning } from "../src/lib/telegram.ts";

test("advance notice uses the Tunis calendar across midnight and year-end", () => {
  const today = garageLocalTime(new Date("2026-12-31T23:05Z")).slice(0, 10);
  assert.equal(today, "2027-01-01");
  assert.equal(nextDay("2026-12-31"), today);
  assert.equal(canReserveDate(today, today), false);
  assert.equal(canReserveDate("2026-12-31", today), false);
  assert.equal(canReserveDate("2027-01-02", today), true);
  assert.equal(canReserveDate("2027-02-29", today), false);
});

test("half-days divide eight complete hours and Sundays remain closed", () => {
  const date = "2026-12-07";
  const slots = appointmentSlots(date);
  assert.equal(slots.length, 8);
  assert.equal(slots[0], date + "T09:00");
  assert.equal(slots.at(-1), date + "T16:00");
  assert.deepEqual(appointmentSlots(date, "morning"), slots.slice(0, 4));
  assert.deepEqual(appointmentSlots(date, "afternoon"), slots.slice(4));
  assert.deepEqual(appointmentSlots("2026-12-06"), []);
  assert.deepEqual(overlappingStarts(slots[4]), [date + "T12:30", date + "T13:00", date + "T13:30"]);
});

test("each saved bot token uses authenticated encryption with a fresh nonce", t => {
  const original = process.env.TELEGRAM_ENCRYPTION_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.TELEGRAM_ENCRYPTION_KEY;
    else process.env.TELEGRAM_ENCRYPTION_KEY = original;
  });
  process.env.TELEGRAM_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const first = encryptBotToken("example");
  assert.notEqual(first, encryptBotToken("example"));
  assert.equal(decryptBotToken(first), "example");
  const [iv, tag, data] = first.split(".");
  const corrupted = Buffer.from(data, "base64");
  corrupted[0] ^= 1;
  assert.throws(() => decryptBotToken([iv, tag, corrupted.toString("base64")].join(".")));
});

test("daily Telegram delivery includes the count, plate, problem and entire long plans", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, request) => {
    calls.push({ url, body: request.body });
    return Response.json({ ok: true });
  });
  const day = { date: "2026-12-07", bookings: [] };
  await sendPlanning("example", "-12345", day);
  assert.match(calls[0].body.get("text"), /0 rendez-vous/);
  const job = { plate: "001 TU 02", model: "Peugeot 208", slot: day.date + "T09:00", reason: "Freinage" };
  await sendPlanning("example", "-12345", { ...day, bookings: [job] });
  assert.match(calls[1].body.get("text"), /1 rendez-vous[\s\S]*09:00 · 001 TU 02 · Peugeot 208\nFreinage/);
  const jobs = Array.from({ length: 8 }, (_, i) => ({ ...job, reason: "x".repeat(499) + i }));
  await sendPlanning("example", "-12345", { ...day, bookings: jobs });
  assert.ok(calls[2].url.endsWith("/sendDocument"));
  assert.equal(calls[2].body.get("chat_id"), "-12345");
  assert.ok((await calls[2].body.get("document").text()).endsWith(jobs.at(-1).reason));
});

test("calendar uses Monday-first columns and handles leap months and year boundaries", () => {
  const feb = calendarMonth("2024-02-29");
  assert.equal(feb.offset, 3);
  assert.equal(feb.days.length, 29);
  assert.equal(feb.days.at(-1), "2024-02-29");
  assert.equal(feb.next, "2024-03-01");
  assert.equal(calendarMonth("2025-02-14").days.length, 28);
  assert.equal(calendarMonth("2024-01-31").previous, "2023-12-01");
  assert.equal(calendarMonth("2024-12-01").next, "2025-01-01");
});
