"use client";

import type { ReactNode } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Select, type SelectOption } from "@/components/ui/select";
import { FormField } from "./FormField";

interface SelectFieldProps<T extends FieldValues> {
  name: Path<T>;
  control: Control<T>;
  label: ReactNode;
  options: SelectOption[];
  placeholder?: string;
  hint?: ReactNode;
}

/** Searchable select bound to react-hook-form. */
export function SelectField<T extends FieldValues>({ name, control, label, options, placeholder, hint }: SelectFieldProps<T>) {
  const id = `f-${String(name)}`;
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <FormField id={id} label={label} error={fieldState.error?.message} hint={hint}>
          <Select
            id={id}
            value={field.value ?? ""}
            onChange={field.onChange}
            options={options}
            placeholder={placeholder}
            aria-invalid={Boolean(fieldState.error)}
          />
        </FormField>
      )}
    />
  );
}
