import { randomUUID } from "node:crypto";
import { getDatabase } from "@/lib/mongodb";
import { decryptBotToken, sendPlanning } from "@/lib/telegram";
import { workshopDay } from "@/lib/workshop-schedule";

export async function notifyMechanics(date: string) {
  const mechanics = (await getDatabase()).collection("mechanics");
  const eligible = { active: true, "telegram.token": { $exists: true }, telegramSent: { $ne: date } };
  const schedule = await workshopDay(date);
  let sent = 0, failed = 0;
  for await (const { _id } of mechanics.find(eligible, { projection: { _id: 1 } })) {
    const lease = randomUUID();
    const mechanic = await mechanics.findOneAndUpdate({
      _id, ...eligible, $or: [{ telegramLeaseUntil: { $exists: false } }, { telegramLeaseUntil: { $lt: new Date() } }],
    }, { $set: { telegramLease: lease, telegramLeaseUntil: new Date(Date.now() + 120_000) } }, {
      returnDocument: "after", projection: { telegram: 1 },
    });
    if (!mechanic) continue;
    const claim = { _id, telegramLease: lease };
    const release = { telegramLease: "", telegramLeaseUntil: "" } as const;
    try {
      await sendPlanning(decryptBotToken(mechanic.telegram.token), mechanic.telegram.chatId, schedule);
    } catch {
      await mechanics.updateOne(claim, { $unset: release });
      failed++;
      continue;
    }
    await mechanics.updateOne(claim, { $set: { telegramSent: date }, $unset: release });
    sent++;
  }
  return { sent, failed };
}
