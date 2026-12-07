export const MAX_APPOINTMENT_REASON_LENGTH = 500;

const garageClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Africa/Tunis",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function garageLocalTime(now = new Date()) {
  return garageClock.format(now).replace(" ", "T");
}

export function isBookingDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isGarageClosed(date: string) {
  return new Date(date + "T00:00:00Z").getUTCDay() === 0;
}

export function nextDay(date: string) {
  const midnight = new Date(date + "T00:00:00Z");
  midnight.setUTCDate(midnight.getUTCDate() + 1);
  return midnight.toISOString().slice(0, 10);
}

export function canReserveDate(date: unknown, today = garageLocalTime().slice(0, 10)): date is string {
  return isBookingDate(date) && date > today;
}

export type ClosurePeriod = "day" | "morning" | "afternoon";

export function appointmentSlots(date: string, period: ClosurePeriod = "day") {
  const slots: string[] = [];
  if (isGarageClosed(date)) return slots;
  const start = period === "afternoon" ? 13 : 9;
  const end = period === "morning" ? 13 : 17;
  for (let hour = start; hour < end; hour++) {
    const prefix = date + "T" + String(hour).padStart(2, "0");
    slots.push(prefix + ":00");
  }
  return slots;
}

// A legacy reservation can begin half an hour before or after a new hourly start.
export function overlappingStarts(slot: string) {
  const date = slot.slice(0, 10);
  const hour = Number(slot.slice(11, 13));
  return [date + "T" + String(hour - 1).padStart(2, "0") + ":30", slot, slot.slice(0, 14) + "30"];
}
