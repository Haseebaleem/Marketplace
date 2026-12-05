import type { ReactNode, TextareaHTMLAttributes } from "react";
import type { FieldValues, Path, UseFormRegister } from "react-hook-form";
import { Textarea } from "@/components/ui/textarea";
import { FormField, fieldAria } from "./FormField";

interface TextareaFieldProps<T extends FieldValues> extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "name"> {
  name: Path<T>;
  label: ReactNode;
  register: UseFormRegister<T>;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
}

export function TextareaField<T extends FieldValues>({ name, label, register, error, hint, optional, ...rest }: TextareaFieldProps<T>) {
  const id = `f-${String(name).replace(/\./g, "-")}`;
  return (
    <FormField id={id} label={label} error={error} hint={hint} optional={optional}>
      <Textarea {...fieldAria(id, error, hint)} {...register(name)} {...rest} />
    </FormField>
  );
}
