import { createHash } from "node:crypto";

/**
 * ZATCA (Fatoora) e-invoicing helpers for simplified tax invoices (B2C).
 *
 * What this covers: the Phase 1 QR code (TLV, base64), a UBL 2.1 invoice
 * document with its Invoice Counter Value (ICV), UUID and the hash chain
 * (each document carries the previous one's hash, PIH).
 *
 * What it does not: Phase 2 (integration) needs a ZATCA-issued CSID to sign
 * every document (XAdES, ECDSA secp256k1) and report it to the Fatoora API
 * within 24 hours. That needs onboarding with ZATCA, so documents produced
 * here are unsigned.
 */

/** PIH of the very first document: base64 of the SHA-256 of "0". */
export const ZATCA_FIRST_PIH = "NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==";

export const VAT_RATE = 0.15;

/** Prices on the marketplace include VAT; this splits a gross amount in halalas. */
export const splitVat = (grossCents: number) => {
  const vat = Math.round((grossCents * VAT_RATE) / (1 + VAT_RATE));
  return { net: grossCents - vat, vat, gross: grossCents };
};

const money = (cents: number) => (cents / 100).toFixed(2);

/** Tag-length-value, UTF-8, base64: the QR code content ZATCA's app reads. */
export const zatcaQr = (fields: {
  sellerName: string;
  vatNumber: string;
  timestamp: string;
  totalInclVat: string;
  vatAmount: string;
}) => {
  const values = [fields.sellerName, fields.vatNumber, fields.timestamp, fields.totalInclVat, fields.vatAmount];
  const parts = values.map((value, i) => {
    const bytes = Buffer.from(value, "utf8");
    if (bytes.length > 255) throw new Error(`QR field ${i + 1} is too long`);
    return Buffer.concat([Buffer.from([i + 1, bytes.length]), bytes]);
  });
  return Buffer.concat(parts).toString("base64");
};

/** Reads a TLV QR back (tests, and to check what a code says). */
export const decodeZatcaQr = (base64: string) => {
  const buf = Buffer.from(base64, "base64");
  const out: Record<number, string> = {};
  for (let i = 0; i < buf.length; ) {
    const tag = buf[i]!;
    const len = buf[i + 1]!;
    out[tag] = buf.subarray(i + 2, i + 2 + len).toString("utf8");
    i += 2 + len;
  }
  return out;
};

export const sha256Base64 = (text: string) => createHash("sha256").update(text, "utf8").digest("base64");

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export interface ZatcaSeller {
  name: string;
  vatNumber: string;
  crNumber: string;
  street: string;
  building: string;
  district: string;
  city: string;
  postalCode: string;
}

export interface ZatcaLine {
  name: string;
  quantity: number;
  /** Line total incl. VAT, in halalas. */
  grossCents: number;
}

export interface ZatcaDocumentInput {
  type: "INVOICE" | "CREDIT_NOTE";
  number: string;
  uuid: string;
  icv: number;
  issuedAt: Date;
  previousHash: string;
  seller: ZatcaSeller;
  buyerName: string;
  lines: ZatcaLine[];
  /** Credit notes: the original invoice and why. */
  billingReference?: string;
  reason?: string;
}

export interface ZatcaLineAmounts {
  name: string;
  quantity: number;
  unitCents: number;
  netCents: number;
  vatCents: number;
  grossCents: number;
}

export const lineAmounts = (lines: ZatcaLine[]): ZatcaLineAmounts[] =>
  lines.map((l) => {
    const { net, vat, gross } = splitVat(l.grossCents);
    return { name: l.name, quantity: l.quantity, unitCents: Math.round(net / l.quantity), netCents: net, vatCents: vat, grossCents: gross };
  });

/**
 * Builds the document. Returns the XML that is hashed (no QR, as ZATCA
 * hashes the invoice without its QR and signature), its hash, the QR and
 * the final XML with the QR embedded.
 */
export const buildZatcaDocument = (input: ZatcaDocumentInput) => {
  const lines = lineAmounts(input.lines);
  const net = lines.reduce((n, l) => n + l.netCents, 0);
  const vat = lines.reduce((n, l) => n + l.vatCents, 0);
  const gross = net + vat;
  const date = input.issuedAt.toISOString().slice(0, 10);
  const time = input.issuedAt.toISOString().slice(11, 19);
  const s = input.seller;
  const credit = input.type === "CREDIT_NOTE";

  const lineXml = lines
    .map(
      (l, i) => `
  <cac:InvoiceLine>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="PCE">${l.quantity}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="SAR">${money(l.netCents)}</cbc:LineExtensionAmount>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="SAR">${money(l.vatCents)}</cbc:TaxAmount>
      <cbc:RoundingAmount currencyID="SAR">${money(l.grossCents)}</cbc:RoundingAmount>
    </cac:TaxTotal>
    <cac:Item>
      <cbc:Name>${esc(l.name)}</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>15.00</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="SAR">${money(l.unitCents)}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`,
    )
    .join("");

  const body = (qrBlock: string) => `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ProfileID>reporting:1.0</cbc:ProfileID>
  <cbc:ID>${esc(input.number)}</cbc:ID>
  <cbc:UUID>${input.uuid}</cbc:UUID>
  <cbc:IssueDate>${date}</cbc:IssueDate>
  <cbc:IssueTime>${time}</cbc:IssueTime>
  <cbc:InvoiceTypeCode name="0200000">${credit ? "381" : "388"}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>SAR</cbc:DocumentCurrencyCode>
  <cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>${
    credit && input.billingReference
      ? `
  <cac:BillingReference>
    <cac:InvoiceDocumentReference><cbc:ID>${esc(input.billingReference)}</cbc:ID></cac:InvoiceDocumentReference>
  </cac:BillingReference>`
      : ""
  }
  <cac:AdditionalDocumentReference>
    <cbc:ID>ICV</cbc:ID>
    <cbc:UUID>${input.icv}</cbc:UUID>
  </cac:AdditionalDocumentReference>
  <cac:AdditionalDocumentReference>
    <cbc:ID>PIH</cbc:ID>
    <cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${input.previousHash}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment>
  </cac:AdditionalDocumentReference>${qrBlock}
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification><cbc:ID schemeID="CRN">${esc(s.crNumber)}</cbc:ID></cac:PartyIdentification>
      <cac:PostalAddress>
        <cbc:StreetName>${esc(s.street)}</cbc:StreetName>
        <cbc:BuildingNumber>${esc(s.building)}</cbc:BuildingNumber>
        <cbc:CitySubdivisionName>${esc(s.district)}</cbc:CitySubdivisionName>
        <cbc:CityName>${esc(s.city)}</cbc:CityName>
        <cbc:PostalZone>${esc(s.postalCode)}</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>SA</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>${esc(s.vatNumber)}</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>${esc(s.name)}</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity><cbc:RegistrationName>${esc(input.buyerName)}</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>${
    credit
      ? `
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>48</cbc:PaymentMeansCode>
    <cbc:InstructionNote>${esc(input.reason ?? "Cancelled or refunded")}</cbc:InstructionNote>
  </cac:PaymentMeans>`
      : `
  <cac:PaymentMeans><cbc:PaymentMeansCode>48</cbc:PaymentMeansCode></cac:PaymentMeans>`
  }
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="SAR">${money(vat)}</cbc:TaxAmount>
  </cac:TaxTotal>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="SAR">${money(vat)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="SAR">${money(net)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="SAR">${money(vat)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>15.00</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="SAR">${money(net)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="SAR">${money(net)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="SAR">${money(gross)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="SAR">${money(gross)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${lineXml}
</Invoice>
`;

  const unsigned = body("");
  const hash = sha256Base64(unsigned);
  const qr = zatcaQr({
    sellerName: s.name,
    vatNumber: s.vatNumber,
    timestamp: `${date}T${time}Z`,
    totalInclVat: money(gross),
    vatAmount: money(vat),
  });
  const xml = body(`
  <cac:AdditionalDocumentReference>
    <cbc:ID>QR</cbc:ID>
    <cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${qr}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment>
  </cac:AdditionalDocumentReference>`);

  return { lines, netCents: net, vatCents: vat, grossCents: gross, hash, qr, xml };
};
