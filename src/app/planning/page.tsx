import { CalendarDays } from "lucide-react";
import { calendarMonth } from "@/lib/calendar-month";
import { WorkspaceHeader, WorkspaceNavigation } from "../workspace-navigation";
import workspace from "../page.module.css";
import MonthCalendar from "./month-calendar";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ObjectId } from "mongodb";
import { appointmentSlots, overlappingStarts, garageLocalTime, isBookingDate, isGarageClosed } from "@/lib/appointment-times";
import { getSessionUser } from "@/lib/auth";
import { blockedSlots } from "@/lib/calendar-blocks";
import { getDatabase } from "@/lib/mongodb";
import { workshopDay, workshopMonth } from "@/lib/workshop-schedule";
import { ClosureForm, TelegramForm, AppointmentEditor, NewAppointment } from "./settings";
import styles from "./planning.module.css";

export const metadata = { title: "Rendez-vous | Atelier" };

async function Planning({ searchParams }: PageProps<"/planning">) {
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/connexion");
  const now = garageLocalTime();
  const today = now.slice(0, 10);
  const requested = (await searchParams).date;
  const date = isBookingDate(requested) ? requested : today;
  const mechanics = (await getDatabase()).collection("mechanics");
  const month = calendarMonth(date);
  const [day, blocked, account, counts] = await Promise.all([
    workshopDay(date, true), blockedSlots(date),
    mechanics.findOne({ _id: new ObjectId(user.id) }, { projection: { "telegram.chatId": 1 } }),
    workshopMonth(month.start, month.days[month.days.length - 1]),
  ]);
  const label = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
  const occupied = new Set([...blocked, ...day.bookings.map(b => b.slot)]);
  const available = appointmentSlots(date).filter(slot => !overlappingStarts(slot).some(start => occupied.has(start)));
  return <div className={workspace.shell}>
    <WorkspaceNavigation section="Rendez-vous" user={user} />
    <main className={workspace.main}><WorkspaceHeader section="Rendez-vous" user={user} />
    <div className={workspace.content}><div className={styles.page}>
    <div className={workspace.pageHeading}><div><div className={workspace.eyebrow}><CalendarDays size={15} /> Atelier · Tunis</div><h1>Rendez-vous</h1></div></div>
    <MonthCalendar date={date} today={today} month={month} counts={counts} />
    <form className={styles.controls} action="/planning">
      <label>Journée à consulter<input type="date" name="date" defaultValue={date} key={date} required /></label>
      <button>Afficher</button>
    </form>
    <div className={styles.dayHeader} id="journee"><h2>{label}</h2><a href="#calendrier">Retour au calendrier</a></div>
    <section><h3>Rendez-vous ({day.bookings.length})</h3>
      {day.bookings.length ? <ul>{day.bookings.map(b => <li key={b.slot}>
        <strong>{b.slot.slice(11)} · {b.plate}</strong><span>{b.model}</span><p>{b.reason || "Motif non renseigné"}</p>
        {b.slot > now && <AppointmentEditor key={b.slot + b.reason} booking={b} today={today} />}
      </li>)}</ul> : <p>Aucun rendez-vous pour cette journée.</p>}
      {date > today && available.length > 0 && <NewAppointment key={date} available={available} />}
      {day.changes.length > 0 && <><h4>Reports et annulations</h4><ul>{day.changes.map(change => <li key={change.id}>
        <strong>{change.slot.slice(11)} · {change.plate}</strong><p>{change.movedTo
          ? "Reporté au " + new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(new Date(change.movedTo + ":00Z"))
          : "Annulé"}{change.reason && " · " + change.reason}</p>
      </li>)}</ul></>}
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
    </div></div></main>
  </div>;
}

export default function PlanningPage(props: PageProps<"/planning">) {
  return <Suspense fallback={<main className={styles.page}>Chargement du planning…</main>}><Planning {...props} /></Suspense>;
}
