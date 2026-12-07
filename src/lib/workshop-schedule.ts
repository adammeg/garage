import type { DailyBooking } from "@/lib/daily-schedule";
import type { ServiceRecord } from "@/lib/garage";
import { getDatabase } from "@/lib/mongodb";
import { vehicleStatus } from "@/lib/vehicle-status";

type DayVehicle = {
  plate: string; make?: string; model?: string; status?: string; bookingOnly?: boolean;
  appointmentSlots?: string[]; appointmentReasons?: Record<string, string>;
  history?: ServiceRecord[];
};

export async function workshopDay(date: string, includeServices = false) {
  const vehicles = (await getDatabase()).collection<DayVehicle>("vehicles");
  const start = date + "T00:00", end = date + "T23:59";
  const bySlot = { appointmentSlots: { $elemMatch: { $gte: start, $lte: end } } };
  const rows = vehicles.find({
    calendarBlock: { $ne: true },
    $or: includeServices ? [bySlot, { "history.date": date }] : [bySlot],
  }, { projection: {
    plate: 1, make: 1, model: 1, status: 1, bookingOnly: 1,
    appointmentSlots: 1, appointmentReasons: 1,
    ...(includeServices && { history: { $filter: { input: "$history", as: "job", cond: { $eq: ["$$job.date", date] } } } }),
  } });
  const bookings: DailyBooking[] = [];
  const services: (ServiceRecord & { plate: string; model: string })[] = [];
  for await (const vehicle of rows) {
    const model = vehicle.bookingOnly ? "Véhicule à enregistrer" : [vehicle.make, vehicle.model].filter(Boolean).join(" ");
    for (const slot of vehicle.appointmentSlots ?? []) {
      if (slot < start || slot > end) continue;
      bookings.push({ slot, plate: vehicle.plate, model, reason: vehicle.appointmentReasons?.[slot] ?? null,
        status: vehicle.bookingOnly ? null : vehicleStatus(vehicle.status) });
    }
    for (const job of vehicle.history ?? []) services.push({ ...job, plate: vehicle.plate, model });
  }
  bookings.sort((a, b) => a.slot.localeCompare(b.slot));
  services.sort((a, b) => a.plate.localeCompare(b.plate));
  return { date, bookings, services };
}
