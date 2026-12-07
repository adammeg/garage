import { ObjectId, type Collection } from "mongodb";
import { vehicleStatus, type VehicleStatus } from "./vehicle-status";

export type ServiceRecord = { id: string; date: string; kind: string; mileage: number; notes: string; mechanic: string };
export type VehicleRecord = { fuelCardCode: string; id: string; plate: string; make: string; model: string; year: number; owner: string; phone: string; mileage: number; nextOil: number; status: VehicleStatus; arrived: string; history: ServiceRecord[] };

export function vehicleFromDocument(document: Record<string, unknown>): VehicleRecord {
  return {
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

export function validFuelCardCode(code: unknown) {
  return code === undefined || (typeof code === "string" && code.trim().length <= 80);
}
