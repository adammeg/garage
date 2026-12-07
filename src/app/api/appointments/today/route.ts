import { garageLocalTime } from "@/lib/appointment-times";
import { getSessionUser } from "@/lib/auth";
import { workshopDay } from "@/lib/workshop-schedule";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  if (!await getSessionUser()) {
    return Response.json({ error: "Veuillez vous connecter à l’atelier." }, { status: 401, headers });
  }

  const date = garageLocalTime().slice(0, 10);
  const { bookings } = await workshopDay(date);
  return Response.json({ date, bookings }, { headers });
}
