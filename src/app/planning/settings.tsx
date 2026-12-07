"use client";

import { useActionState, useState } from "react";
import { configureTelegram, setClosure } from "./actions";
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
