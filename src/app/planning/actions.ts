"use server";

import { MongoServerError, ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { appointmentSlots, canReserveDate, overlappingStarts, MAX_APPOINTMENT_REASON_LENGTH, garageLocalTime, isBookingDate, isGarageClosed } from "@/lib/appointment-times";
import { getSessionUser } from "@/lib/auth";
import { reserveAppointmentDetails } from "@/lib/booking";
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

export async function addAppointment(_: string, form: FormData) {
  if (!await getSessionUser()) return "Reconnectez-vous à l’atelier.";
  const result = await reserveAppointmentDetails({ plate: form.get("plate"), slot: form.get("slot"), reason: form.get("reason") });
  if (!result.ok) return (await result.json()).error as string;
  revalidatePath("/planning");
  return "Rendez-vous enregistré.";
}

export async function editAppointment(_: string, form: FormData) {
  if (!await getSessionUser()) return "Reconnectez-vous à l’atelier.";
  const id = String(form.get("vehicleId")), original = String(form.get("original"));
  const now = garageLocalTime();
  if (!ObjectId.isValid(id) || !/^\d{4}-\d{2}-\d{2}T\d{2}:(00|30)$/.test(original) || original <= now) {
    return "Seuls les rendez-vous à venir peuvent être modifiés.";
  }
  const action = form.get("action");
  if (action !== "save" && action !== "cancel") return "Action invalide.";
  const cancel = action === "cancel";
  const target = String(form.get("date")) + "T" + String(form.get("time"));
  const move = !cancel && target !== original;
  const reason = String(form.get("reason") ?? "").trim();
  if (!cancel && (!reason || reason.length > MAX_APPOINTMENT_REASON_LENGTH)) return "Indiquez un motif valide.";
  if (move && (!canReserveDate(target.slice(0, 10), now.slice(0, 10)) || !appointmentSlots(target.slice(0, 10)).includes(target))) {
    return "Choisissez un créneau d’une heure à partir de demain, du lundi au samedi.";
  }

  const vehicles = (await getDatabase()).collection("vehicles");
  const previousReason = String(form.get("previousReason") ?? "") || null;
  const filter = { _id: new ObjectId(id), calendarBlock: { $ne: true },
    appointmentSlots: { $eq: original, ...(move && { $ne: target }) },
    [`appointmentReasons.${original}`]: previousReason,
  };
  const conflict = "Ce créneau est déjà occupé ou bloqué.";
  if (move) {
    await vehicles.createIndex({ appointmentSlots: 1 }, { unique: true, sparse: true });
    if (await vehicles.findOne({ appointmentSlots: { $in: overlappingStarts(target).filter(s => s !== original) } }, { projection: { _id: 1 } })) return conflict;
  }
  // Release and claim the two slots on the same vehicle in one indexed write.
  const stages = [];
  if (move || cancel) {
    const remaining = { $setDifference: ["$appointmentSlots", [original]] };
    stages.push({ $set: {
      appointmentSlots: move ? { $concatArrays: [remaining, [target]] } : { $cond: [{ $size: remaining }, remaining, "$$REMOVE"] },
      appointmentChanges: { $concatArrays: [{ $ifNull: ["$appointmentChanges", []] }, { $literal: [{
        id: crypto.randomUUID(), slot: original, reason: previousReason, movedTo: move ? target : null,
      }] }] },
    } }, { $unset: `appointmentReasons.${original}` });
  }
  if (!cancel) stages.push({ $set: { [`appointmentReasons.${target}`]: { $literal: reason } } });
  try {
    const result = await vehicles.updateOne(filter, stages);
    if (!result.matchedCount) return "Ce rendez-vous a changé. Actualisez le calendrier.";
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return conflict;
    throw error;
  }
  revalidatePath("/planning");
  return cancel ? "Rendez-vous annulé." : "Rendez-vous enregistré.";
}
