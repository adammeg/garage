import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { idFilter, normalizePlate, validFuelCardCode, vehicleFromDocument } from "@/lib/garage";
import { garageLocalTime } from "@/lib/appointment-times";
import { requireSession } from "@/lib/auth";
import { isVehicleStatus, vehicleStatus } from "@/lib/vehicle-status";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const filter = idFilter(id);
  if (!filter) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });
  const vehicle = await (await getDatabase()).collection("vehicles").findOne(filter);
  if (!vehicle) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });
  return NextResponse.json({ vehicle: vehicleFromDocument(vehicle) });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let user;
  try { user = await requireSession(); } catch { return NextResponse.json({ error: "Non authentifié." }, { status: 401 }); }

  const { id } = await params;
  const filter = idFilter(id);
  if (!filter) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });

  const body = await request.json();
  const database = await getDatabase();

  if (body.action === "status") {
    if (!isVehicleStatus(body.status)) return NextResponse.json({ error: "Statut invalide." }, { status: 400 });
    const vehicle = await database.collection("vehicles").findOneAndUpdate(filter,
      { $set: { status: body.status, updatedAt: new Date() } }, { returnDocument: "after" });
    if (!vehicle) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });
    return NextResponse.json({ vehicle: vehicleFromDocument(vehicle) });
  }

  if (body.action === "update") {
    if (!validFuelCardCode(body.fuelCardCode)) return NextResponse.json({ error: "Code de carte carburant invalide (80 caractères maximum)." }, { status: 400 });
    const plate = normalizePlate(String(body.plate || ""));
    const mileage = Number(body.mileage);
    const nextOil = Number(body.nextOil);
    const year = Number(body.year);
    const legacyStatuses = ["Waiting", "Ready", "In service"];
    if (body.status !== undefined && !isVehicleStatus(body.status) && !legacyStatuses.includes(body.status)) {
      return NextResponse.json({ error: "Statut invalide." }, { status: 400 });
    }
    if (!plate || !body.make || !body.model || !Number.isFinite(year) || !Number.isFinite(mileage) || !Number.isFinite(nextOil)) {
      return NextResponse.json({ error: "Veuillez renseigner les informations valides du véhicule." }, { status: 400 });
    }

    const duplicate = await database.collection("vehicles").findOne({ plateKey: plate.replace(/\s/g, ""), _id: { $ne: filter._id } });
    if (duplicate) return NextResponse.json({ error: "Un autre véhicule utilise déjà cette immatriculation." }, { status: 409 });

    const result = await database.collection("vehicles").findOneAndUpdate(
      filter,
      { $set: { ...(body.fuelCardCode === undefined ? {} : { fuelCardCode: body.fuelCardCode.trim() }), plate, plateKey: plate.replace(/\s/g, ""), make: String(body.make).trim(), model: String(body.model).trim(), year, owner: String(body.owner || "").trim(), phone: String(body.phone || "").trim(), mileage, nextOil, updatedAt: new Date(), ...(body.status === undefined ? {} : { status: vehicleStatus(body.status) }) } },
      { returnDocument: "after" },
    );
    if (!result) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });
    return NextResponse.json({ vehicle: vehicleFromDocument(result) });
  }

  const mileage = Number(body.mileage);
  if (!body.kind || !Number.isFinite(mileage)) return NextResponse.json({ error: "Les informations de l’intervention sont incomplètes." }, { status: 400 });

  const existing = await database.collection("vehicles").findOne(filter);
  if (!existing) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });

  const service = { id: crypto.randomUUID(), date: garageLocalTime().slice(0, 10), kind: String(body.kind), mileage, notes: String(body.notes || "").trim(), mechanic: user.role === "mechanic" ? user.name : String(body.mechanic || "Mécanicien").trim() };
  const nextOil = service.kind === "Oil & filter change" ? mileage + 10000 : Number(existing.nextOil);
  const update = { $set: { mileage, nextOil, status: body.ready ? "active" : "maintenance", updatedAt: new Date() }, $push: { history: { $each: [service], $position: 0 } } };
  await database.collection("vehicles").updateOne(filter, update as never);
  const vehicle = await database.collection("vehicles").findOne(filter);
  return NextResponse.json({ vehicle: vehicleFromDocument(vehicle!) });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireSession(); } catch { return NextResponse.json({ error: "Non authentifié." }, { status: 401 }); }
  const { id } = await params;
  const filter = idFilter(id);
  if (!filter) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });
  const result = await (await getDatabase()).collection("vehicles").deleteOne(filter);
  if (!result.deletedCount) return NextResponse.json({ error: "Véhicule introuvable." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
