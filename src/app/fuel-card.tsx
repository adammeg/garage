import type { VehicleRecord } from "@/lib/garage";

type Card = Pick<VehicleRecord, "fuelCardNumber" | "fuelCardCode">;

export function FuelCardFields({ vehicle }: { vehicle?: Card }) {
  return <>
    <label>Numéro de carte carburant (facultatif)
      <input name="fuelCardNumber" maxLength={80} defaultValue={vehicle?.fuelCardNumber} />
    </label>
    <label>Code de carte carburant (facultatif)
      <input name="fuelCardCode" maxLength={80} defaultValue={vehicle?.fuelCardCode} />
    </label>
  </>;
}

export function FuelCardDetails({ vehicle, className }: { vehicle: Card; className?: string }) {
  const { fuelCardNumber, fuelCardCode } = vehicle;
  if (!fuelCardNumber && !fuelCardCode) return null;
  return <section className={className}>
    <h2>Carte carburant</h2>
    <dl>
      {fuelCardNumber && <><dt>Numéro de carte</dt><dd><code translate="no">{fuelCardNumber}</code></dd></>}
      {fuelCardCode && <><dt>Code</dt><dd><code translate="no">{fuelCardCode}</code></dd></>}
    </dl>
  </section>;
}
