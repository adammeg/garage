import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { DailySchedule } from "./daily-schedule";

function encryptionKey() {
  const hex = process.env.TELEGRAM_ENCRYPTION_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("Telegram encryption key unavailable");
  return Buffer.from(hex, "hex");
}

export function encryptBotToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(value => value.toString("base64")).join(".");
}

export function decryptBotToken(stored: string) {
  const [iv, tag, ciphertext] = stored.split(".").map(value => Buffer.from(value, "base64"));
  const cipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(ciphertext), cipher.final()]).toString("utf8");
}

export async function sendPlanning(token: string, chatId: string, schedule: DailySchedule) {
  const title = `Planning du ${schedule.date} · ${schedule.bookings.length} rendez-vous`;
  const lines = schedule.bookings.map(b => `${b.slot.slice(11)} · ${b.plate} · ${b.model}\n${b.reason || "Motif non renseigné"}`);
  const message = [title, ...lines].join("\n\n");
  const form = new FormData();
  form.set("chat_id", chatId);
  const attachment = message.length > 4096;
  if (attachment) {
    form.set("caption", title);
    form.set("document", new Blob([message], { type: "text/plain;charset=utf-8" }), `planning-${schedule.date}.txt`);
  } else {
    form.set("text", message);
  }
  const method = attachment ? "sendDocument" : "sendMessage";
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST", body: form, signal: AbortSignal.timeout(10_000), cache: "no-store",
  });
  if (!response.ok || !(await response.json()).ok) throw new Error("Telegram delivery failed");
}
