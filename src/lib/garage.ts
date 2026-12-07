import { ObjectId, type Collection } from "mongodb";
import { vehicleStatus, type VehicleStatus } from "./vehicle-status";

export type ServiceRecord = { id: string; date: string; kind: string; mileage: number; notes: string; mechanic: string };
export type VehicleRecord = { fuelCardNumber: string; fuelCardCode: string; id: string; plate: string; make: string; model: string; year: number; owner: string; phone: string; mileage: number; nextOil: number; status: VehicleStatus; arrived: string; history: ServiceRecord[] };

export function vehicleFromDocument(document: Record<string, unknown>): VehicleRecord {
  return {
    fuelCardNumber: String(document.fuelCardNumber ?? ""),
    fuelCardCode: String(document.fuelCardCode ?? ""),
    id: String(document._id), plate: String(document.plate), make: String(document.make), model: String(document.model),
    year: Number(document.year), owner: String(document.owner), phone: String(document.phone || ""), mileage: Number(document.mileage),
    nextOil: Number(document.nextOil), status: vehicleStatus(document.status), arrived: String(document.arrived),
    history: Array.isArray(document.history) ? document.history as ServiceRecord[] : [],
  };
}

export function idFilter(id: string) {
  return ObjectId.isValid(id) ? { _id: new ObjectId(id), bookingOnly: { $ne: true } } : null;
}

export function ensurePlateIndex(vehicles: Pick<Collection, "createIndex">) {
  return vehicles.createIndex({ plateKey: 1 }, { unique: true, sparse: true });
}

export function normalizePlate(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, " ");
}

export function parseFuelCard(body: { fuelCardNumber?: unknown; fuelCardCode?: unknown }) {
  const card: Partial<Pick<VehicleRecord, "fuelCardNumber" | "fuelCardCode">> = {};
  for (const field of ["fuelCardNumber", "fuelCardCode"] as const) {
    const value = body[field];
    if (value === undefined) continue;
    if (typeof value !== "string" || value.trim().length > 80) return null;
    card[field] = value.trim();
  }
  return card;
}
