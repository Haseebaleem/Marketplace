"use client";

import type { FieldErrors, FieldValues, Path, UseFormRegister } from "react-hook-form";
import type { Address } from "@marketplace/shared";
import { FormField, fieldAria } from "@/components/forms/FormField";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/I18nProvider";

type WithAddress = { shippingAddress: Partial<Address> };

const FIELDS: Array<{ name: keyof Address; label: string; autoComplete: string; span?: boolean; optional?: boolean }> = [
  { name: "fullName", label: "Full name", autoComplete: "name" },
  { name: "phone", label: "Phone", autoComplete: "tel" },
  { name: "line1", label: "Address line 1", autoComplete: "address-line1", span: true },
  { name: "line2", label: "District / building (optional details)", autoComplete: "address-line2", span: true, optional: true },
  { name: "city", label: "City", autoComplete: "address-level2" },
  { name: "state", label: "Region", autoComplete: "address-level1", optional: true },
  { name: "postalCode", label: "Postal code", autoComplete: "postal-code" },
  { name: "country", label: "Country", autoComplete: "country-name" },
];

/** Address inputs for any form whose values contain `shippingAddress`. */
export function AddressFields<T extends FieldValues>({ register, errors: rawErrors }: {
  register: UseFormRegister<T>; errors: FieldErrors<T>;
}) {
  const errors = rawErrors as unknown as FieldErrors<WithAddress>;
  const t = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {FIELDS.map((f) => {
        const id = `addr-${f.name}`;
        const error = errors.shippingAddress?.[f.name]?.message;
        return (
          <FormField key={f.name} id={id} label={t(f.label)} optional={f.optional} error={error} className={f.span ? "sm:col-span-2" : undefined}>
            <Input autoComplete={f.autoComplete} {...fieldAria(id, error)} {...register(`shippingAddress.${f.name}` as Path<T>)} />
          </FormField>
        );
      })}
    </div>
  );
}

export const EMPTY_ADDRESS = { fullName: "", phone: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "" };
