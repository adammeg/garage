export function calendarMonth(date: string) {
  const start = date.slice(0, 7) + "-01";
  const cursor = new Date(start + "T00:00:00Z");
  const offset = (cursor.getUTCDay() + 6) % 7;
  cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  const previous = cursor.toISOString().split("T")[0];
  cursor.setUTCMonth(cursor.getUTCMonth() + 2);
  const next = cursor.toISOString().split("T")[0];
  cursor.setUTCDate(0);
  const days = Array.from({ length: cursor.getUTCDate() }, (_, i) => start.slice(0, 8) + String(i + 1).padStart(2, "0"));
  return { start, previous, next, days, offset };
}

export type DayCounts = { bookings: number; services: number; blocked: number; changes: number };
