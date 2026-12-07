import type { DayCounts } from "./calendar-month";
import type { DailyBooking } from "@/lib/daily-schedule";
import type { ServiceRecord } from "@/lib/garage";
import { getDatabase } from "@/lib/mongodb";
import { vehicleStatus } from "@/lib/vehicle-status";

type DayVehicle = {
  plate: string; make?: string; model?: string; status?: string; bookingOnly?: boolean;
  appointmentSlots?: string[]; appointmentReasons?: Record<string, string>;
  history?: ServiceRecord[];
  calendarBlock?: boolean;
  appointmentChanges?: { id: string; slot: string; reason: string | null; movedTo: string | null }[];
};

export async function workshopDay(date: string, includeServices = false) {
  const vehicles = (await getDatabase()).collection<DayVehicle>("vehicles");
  const start = date + "T00:00", end = date + "T23:59";
  const bySlot = { appointmentSlots: { $elemMatch: { $gte: start, $lte: end } } };
  const rows = vehicles.find({
    calendarBlock: { $ne: true },
    $or: includeServices ? [bySlot, { "history.date": date }, { "appointmentChanges.slot": { $gte: start, $lte: end } }] : [bySlot],
  }, { projection: {
    plate: 1, make: 1, model: 1, status: 1, bookingOnly: 1,
    appointmentSlots: 1, appointmentReasons: 1,
    ...(includeServices && { appointmentChanges: { $filter: { input: "$appointmentChanges", as: "change", cond: {
      $and: [{ $gte: ["$$change.slot", start] }, { $lte: ["$$change.slot", end] }],
    } } }, history: { $filter: { input: "$history", as: "job", cond: { $eq: ["$$job.date", date] } } } }),
  } });
  const changes: (NonNullable<DayVehicle["appointmentChanges"]>[number] & { plate: string })[] = [];
  const bookings: (DailyBooking & { vehicleId: string })[] = [];
  const services: (ServiceRecord & { plate: string; model: string })[] = [];
  for await (const vehicle of rows) {
    const model = vehicle.bookingOnly ? "Véhicule à enregistrer" : [vehicle.make, vehicle.model].filter(Boolean).join(" ");
    for (const slot of vehicle.appointmentSlots ?? []) {
      if (slot < start || slot > end) continue;
      bookings.push({ vehicleId: String(vehicle._id), slot, plate: vehicle.plate, model, reason: vehicle.appointmentReasons?.[slot] ?? null,
        status: vehicle.bookingOnly ? null : vehicleStatus(vehicle.status) });
    }
    for (const change of vehicle.appointmentChanges ?? []) changes.push({ ...change, plate: vehicle.plate });
    for (const job of vehicle.history ?? []) services.push({ ...job, plate: vehicle.plate, model });
  }
  bookings.sort((a, b) => a.slot.localeCompare(b.slot));
  services.sort((a, b) => a.plate.localeCompare(b.plate));
  return { date, bookings, services, changes };
}

export async function workshopMonth(start: string, last: string) {
  const vehicles = (await getDatabase()).collection<DayVehicle>("vehicles");
  const slotRange = { $gte: start + "T00:00", $lte: last + "T23:59" };
  const rows = vehicles.find({ $or: [
    { appointmentSlots: { $elemMatch: slotRange } },
    { history: { $elemMatch: { date: { $gte: start, $lte: last } } } },
    { appointmentChanges: { $elemMatch: { slot: slotRange } } },
  ] }, { projection: { _id: 0, calendarBlock: 1, appointmentSlots: 1, "history.date": 1, "appointmentChanges.slot": 1 } });
  const counts: Record<string, DayCounts> = {};
  function count(date: string, field: keyof DayCounts) {
    if (date < start || date > last) return;
    counts[date] ??= { bookings: 0, services: 0, blocked: 0, changes: 0 };
    counts[date][field]++;
  }
  for await (const row of rows) {
    for (const slot of row.appointmentSlots ?? []) count(slot.slice(0, 10), row.calendarBlock ? "blocked" : "bookings");
    for (const job of row.history ?? []) count(job.date, "services");
    for (const change of row.appointmentChanges ?? []) count(change.slot.slice(0, 10), "changes");
  }
  return counts;
}
