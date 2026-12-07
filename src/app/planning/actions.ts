"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { garageLocalTime, isBookingDate, isGarageClosed } from "@/lib/appointment-times";
import { getSessionUser } from "@/lib/auth";
import { changeClosure } from "@/lib/calendar-blocks";
import { getDatabase } from "@/lib/mongodb";
import { encryptBotToken } from "@/lib/telegram";

export async function setClosure(_: string, form: FormData) {
  if (!await getSessionUser()) return "Reconnectez-vous à l’atelier.";
  const date = form.get("date"), period = form.get("period"), action = form.get("action");
  if (!isBookingDate(date) || date < garageLocalTime().slice(0, 10) || isGarageClosed(date)) return "Choisissez un jour ouvré à venir ou aujourd’hui.";
  if (period !== "morning" && period !== "afternoon" && period !== "day") return "Période invalide.";
  if (action !== "close" && action !== "open") return "Action invalide.";
  if (!await changeClosure(date, period, action === "close")) return "Cette période contient déjà un rendez-vous. Le planning est inchangé.";
  revalidatePath("/planning");
  return action === "close" ? "Période bloquée." : "Période rouverte.";
}

export async function configureTelegram(_: string, form: FormData) {
  const user = await getSessionUser();
  if (!user) return "Reconnectez-vous à l’atelier.";
  const mechanics = (await getDatabase()).collection("mechanics");
  const filter = { _id: new ObjectId(user.id) };
  if (form.get("action") === "disable") {
    await mechanics.updateOne(filter, { $unset: { telegram: "" } });
    revalidatePath("/planning");
    return "Notifications désactivées.";
  }
  const token = String(form.get("token") ?? "").trim();
  const chatId = String(form.get("chatId") ?? "").trim();
  if (!/^-?[1-9]\d{0,19}$/.test(chatId)) return "Indiquez un identifiant de discussion numérique.";
  if (!token) {
    const result = await mechanics.updateOne({ ...filter, "telegram.token": { $exists: true } }, { $set: { "telegram.chatId": chatId } });
    if (!result.matchedCount) return "Indiquez le jeton fourni par BotFather.";
  } else {
    if (!/^\d{1,20}:[a-zA-Z0-9_-]{20,128}$/.test(token)) return "Vérifiez le jeton fourni par BotFather.";
    let encrypted: string;
    try { encrypted = encryptBotToken(token); } catch { return "La clé de chiffrement Telegram doit être configurée sur le serveur."; }
    await mechanics.updateOne(filter, { $set: { telegram: { token: encrypted, chatId } } });
  }
  revalidatePath("/planning");
  return "Configuration Telegram enregistrée.";
}
