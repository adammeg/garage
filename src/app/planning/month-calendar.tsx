import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, History, LockKeyhole, Wrench } from "lucide-react";
import { isBookingDate, isGarageClosed } from "@/lib/appointment-times";
import { calendarMonth, type DayCounts } from "@/lib/calendar-month";
import styles from "./planning.module.css";

const markers = [
  { field: "bookings", label: "Rendez-vous", icon: CalendarDays, style: styles.bookingMark },
  { field: "services", label: "Interventions", icon: Wrench, style: styles.serviceMark },
  { field: "blocked", label: "Heures bloquées", icon: LockKeyhole, style: styles.blockMark },
  { field: "changes", label: "Reports et annulations", icon: History, style: styles.changeMark },
] as const;
const dateLabel = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const href = (day: string) => "/planning?date=" + day;

export default function MonthCalendar({ date, today, month, counts }: {
  date: string; today: string; month: ReturnType<typeof calendarMonth>; counts: Record<string, DayCounts>;
}) {
  return <section id="calendrier" aria-label="Calendrier des rendez-vous">
    <div className={styles.calendarHead}>
      <h2>{monthLabel.format(new Date(month.start + "T00:00:00Z"))}</h2>
      <nav aria-label="Parcourir les mois">
        {isBookingDate(month.previous) && <Link href={href(month.previous)} aria-label="Mois précédent"><ChevronLeft size={19} /></Link>}
        <Link href={href(today)}>Aujourd’hui</Link>
        {isBookingDate(month.next) && <Link href={href(month.next)} aria-label="Mois suivant"><ChevronRight size={19} /></Link>}
      </nav>
    </div>
    <div className={styles.grid}>
      {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(day => <span key={day} className={styles.weekday}>{day}</span>)}
      {month.days.map((day, index) => {
        const count = counts[day];
        const marks = count ? markers.filter(m => count[m.field] > 0) : [];
        const closed = isGarageClosed(day);
        const label = [dateLabel.format(new Date(day + "T00:00:00Z")), ...(closed ? ["Fermé le dimanche"] : []),
          ...marks.map(m => count[m.field] + " " + m.label)].join(", ");
        return <Link key={day} href={href(day) + "#journee"} prefetch={false} aria-label={label} aria-current={day === date ? "date" : undefined}
          className={[styles.day, closed && styles.sunday, day === today && styles.today].filter(Boolean).join(" ")}
          style={index === 0 ? { gridColumnStart: month.offset + 1 } : undefined}>
          <time dateTime={day}>{Number(day.slice(-2))}</time>
          <span className={styles.marks} aria-hidden="true">{marks.map(m => <span key={m.field} className={m.style}><m.icon size={12} />{count[m.field]}</span>)}</span>
        </Link>;
      })}
    </div>
    <div className={styles.legend}>{markers.map(m => <span key={m.field} className={m.style}><m.icon size={14} />{m.label}</span>)}</div>
  </section>;
}
