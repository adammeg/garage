import { MongoServerError } from "mongodb";
import { appointmentSlots, overlappingStarts, type ClosurePeriod } from "./appointment-times";
import { getDatabase } from "./mongodb";

// Closures share the unique appointmentSlots index with vehicles. Concurrent bookings
// and closures therefore compete for the same hour in a single atomic write.
type Block = { _id: string; bookingOnly: true; calendarBlock: true; appointmentSlots?: string[] };

export async function blockedSlots(date: string) {
  const vehicles = (await getDatabase()).collection<Block>("vehicles");
  const block = await vehicles.findOne({ _id: "closure:" + date });
  return block?.appointmentSlots ?? [];
}

export async function changeClosure(date: string, period: ClosurePeriod, close: boolean) {
  const vehicles = (await getDatabase()).collection<Block>("vehicles");
  const filter = { _id: "closure:" + date };
  const slots = appointmentSlots(date, period);
  if (!close) {
    const remaining = { $setDifference: ["$appointmentSlots", slots] };
    await vehicles.updateOne(filter, [{ $set: { appointmentSlots: {
      $cond: [{ $gt: [{ $size: { $ifNull: [remaining, []] } }, 0] }, remaining, "$$REMOVE"],
    } } }]);
    return true;
  }
  await vehicles.createIndex({ appointmentSlots: 1 }, { unique: true, sparse: true });
  const conflicts = await vehicles.findOne({
    calendarBlock: { $ne: true }, appointmentSlots: { $in: slots.flatMap(overlappingStarts) },
  }, { projection: { _id: 1 } });
  if (conflicts) return false;
  try {
    await vehicles.updateOne(filter, {
      $setOnInsert: { bookingOnly: true, calendarBlock: true },
      $addToSet: { appointmentSlots: { $each: slots } },
    }, { upsert: true });
    return true;
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return false;
    throw error;
  }
}
