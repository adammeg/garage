"use client";

import { useActionState, useState } from "react";
import { MAX_APPOINTMENT_REASON_LENGTH, nextDay } from "@/lib/appointment-times";
import type { DailyBooking } from "@/lib/daily-schedule";
import { addAppointment, editAppointment, configureTelegram, setClosure } from "./actions";
import styles from "./planning.module.css";

export function ClosureForm({ date }: { date: string }) {
  const [period, setPeriod] = useState("day");
  const [message, action, pending] = useActionState(setClosure, "");
  return <form className={styles.controls} action={action}>
    <input type="hidden" name="date" value={date} />
    <label>Période<select name="period" value={period} onChange={event => setPeriod(event.target.value)}>
      <option value="day">Journée entière · 9 h – 17 h</option>
      <option value="morning">Matin · 9 h – 13 h</option>
      <option value="afternoon">Après-midi · 13 h – 17 h</option>
    </select></label>
    <button disabled={pending} name="action" value="close">Bloquer</button>
    <button className={styles.secondary} disabled={pending} name="action" value="open">Rouvrir</button>
    <p role="status">{message}</p>
  </form>;
}

export function TelegramForm({ chatId }: { chatId: string }) {
  const [message, action, pending] = useActionState(configureTelegram, "");
  return <form className={styles.controls} action={action}>
    <label>Jeton du bot Telegram<input name="token" type="password" autoComplete="new-password" required={!chatId}
      placeholder={chatId ? "Laisser vide pour conserver le jeton" : "Jeton fourni par BotFather"} /></label>
    <label>Identifiant de discussion<input name="chatId" defaultValue={chatId} required placeholder="Chat ID" /></label>
    <button disabled={pending} name="action" value="save">Enregistrer</button>
    {chatId && <button className={styles.secondary} formNoValidate disabled={pending} name="action" value="disable">Désactiver</button>}
    <p role="status">{message}</p>
  </form>;
}

export function NewAppointment({ available }: { available: string[] }) {
  const [message, action, pending] = useActionState(addAppointment, "");
  return <details className={styles.editor}><summary>Ajouter un rendez-vous</summary>
    <form className={styles.controls} action={action}>
      <label>Immatriculation<input name="plate" maxLength={80} required /></label>
      <label>Créneau<select name="slot" required>{available.map(slot =>
        <option value={slot} key={slot}>{slot.slice(11)}</option>)}</select></label>
      <label>Motif<input name="reason" maxLength={MAX_APPOINTMENT_REASON_LENGTH} required /></label>
      <button disabled={pending}>Ajouter</button><p role="status">{message}</p>
    </form>
  </details>;
}

export function AppointmentEditor({ booking, today }: { booking: DailyBooking & { vehicleId: string }; today: string }) {
  const [message, action, pending] = useActionState(editAppointment, "");
  const currentTime = booking.slot.slice(11);
  const times = Array.from({ length: 8 }, (_, i) => String(i + 9).padStart(2, "0") + ":00");
  if (!times.includes(currentTime)) times.push(currentTime);
  return <details className={styles.editor}><summary>Gérer le rendez-vous</summary>
    <form className={styles.controls} action={action} onSubmit={event => {
      const submitter = (event.nativeEvent as SubmitEvent).submitter;
      if (submitter instanceof HTMLButtonElement && submitter.value === "cancel" &&
          !window.confirm("Annuler le rendez-vous de " + booking.plate + " ?")) event.preventDefault();
    }}>
      <input type="hidden" name="vehicleId" value={booking.vehicleId} />
      <input type="hidden" name="original" value={booking.slot} />
      <input type="hidden" name="previousReason" value={booking.reason ?? ""} />
      <label>Date<input type="date" name="date" min={booking.slot.slice(0, 10) === today ? today : nextDay(today)} defaultValue={booking.slot.slice(0, 10)} required /></label>
      <label>Heure<select name="time" defaultValue={currentTime}>{times.sort().map(time => <option key={time}>{time}</option>)}</select></label>
      <label>Motif<input name="reason" maxLength={MAX_APPOINTMENT_REASON_LENGTH} defaultValue={booking.reason ?? ""} required /></label>
      <button name="action" value="save" disabled={pending}>Enregistrer</button>
      <button className={styles.secondary} name="action" value="cancel" formNoValidate disabled={pending}>Annuler le rendez-vous</button>
      <p role="status">{message}</p>
    </form>
  </details>;
}
