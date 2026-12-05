import type { Address } from "@marketplace/shared";

export function AddressView({ address }: { address: Address }) {
  return (
    <address className="text-sm not-italic leading-relaxed">
      <span className="font-medium">{address.fullName}</span>
      <br />
      {address.line1}
      {address.line2 ? <><br />{address.line2}</> : null}
      <br />
      {address.city}
      {address.state ? `, ${address.state}` : ""} {address.postalCode}
      <br />
      {address.country}
      <br />
      <span className="text-muted-foreground">{address.phone}</span>
    </address>
  );
}
