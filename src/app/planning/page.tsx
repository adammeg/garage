import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ObjectId } from "mongodb";
import { garageLocalTime, isBookingDate, isGarageClosed } from "@/lib/appointment-times";
import { getSessionUser } from "@/lib/auth";
import { blockedSlots } from "@/lib/calendar-blocks";
import { getDatabase } from "@/lib/mongodb";
import { workshopDay } from "@/lib/workshop-schedule";
import { ClosureForm, TelegramForm } from "./settings";
import styles from "./planning.module.css";

export const metadata = { title: "Planning et historique | Atelier" };

async function Planning({ searchParams }: PageProps<"/planning">) {
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/connexion");
  const today = garageLocalTime().slice(0, 10);
  const requested = (await searchParams).date;
  const date = isBookingDate(requested) ? requested : today;
  const mechanics = (await getDatabase()).collection("mechanics");
  const [day, blocked, account] = await Promise.all([
    workshopDay(date, true), blockedSlots(date),
    mechanics.findOne({ _id: new ObjectId(user.id) }, { projection: { "telegram.chatId": 1 } }),
  ]);
  const label = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
  return <main className={styles.page}>
    <Link href="/">← Tableau de bord</Link>
    <h1>Planning et historique</h1>
    <form className={styles.controls} action="/planning">
      <label>Journée à consulter<input type="date" name="date" defaultValue={date} key={date} required /></label>
      <button>Afficher</button>
    </form>
    <h2>{label}</h2>
    <section><h3>Rendez-vous ({day.bookings.length})</h3>
      {day.bookings.length ? <ul>{day.bookings.map(b => <li key={b.slot}>
        <strong>{b.slot.slice(11)} · {b.plate}</strong><span>{b.model}</span><p>{b.reason || "Motif non renseigné"}</p>
      </li>)}</ul> : <p>Aucun rendez-vous pour cette journée.</p>}
    </section>
    <section><h3>Interventions réalisées ({day.services.length})</h3>
      {day.services.length ? <ul>{day.services.map(job => <li key={job.id}>
        <strong>{job.plate} · {job.model}</strong><span>{job.kind} · {job.mechanic} · {job.mileage.toLocaleString("fr-FR")} km</span>
        {job.notes && <p>{job.notes}</p>}
      </li>)}</ul> : <p>Aucune intervention enregistrée ce jour.</p>}
    </section>
    <section><h3>Disponibilité de l’atelier</h3>
      <p>{isGarageClosed(date) ? "Fermé le dimanche." : blocked.length ? "Créneaux bloqués · " + blocked.sort().map(slot => slot.slice(11)).join(", ") : "Aucune fermeture enregistrée."}</p>
      {date >= today && !isGarageClosed(date) && <ClosureForm key={date} date={date} />}
    </section>
    <section><h3>Mes notifications Telegram</h3>
      <p>{account?.telegram?.chatId ? "Notifications activées." : "Notifications désactivées."} Le planning est envoyé chaque jour à 7 h, heure de Tunis.</p>
      <p>Créez votre bot avec @BotFather et ouvrez une discussion avec lui en envoyant /start. Pour un groupe, ajoutez-y le bot.</p>
      <TelegramForm chatId={account?.telegram?.chatId ?? ""} />
    </section>
  </main>;
}

export default function PlanningPage(props: PageProps<"/planning">) {
  return <Suspense fallback={<main className={styles.page}>Chargement du planning…</main>}><Planning {...props} /></Suspense>;
}
