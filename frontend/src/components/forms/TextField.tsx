import type { InputHTMLAttributes, ReactNode } from "react";
import type { FieldValues, Path, UseFormRegister } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { FormField, fieldAria } from "./FormField";

interface TextFieldProps<T extends FieldValues> extends Omit<InputHTMLAttributes<HTMLInputElement>, "name"> {
  name: Path<T>;
  label: ReactNode;
  register: UseFormRegister<T>;
  error?: string;
  hint?: ReactNode;
  action?: ReactNode;
  optional?: boolean;
  fieldClassName?: string;
}

export function TextField<T extends FieldValues>({ name, label, register, error, hint, action, optional, fieldClassName, type, ...input }: TextFieldProps<T>) {
  const id = `f-${String(name).replace(/\./g, "-")}`;
  const Control = type === "password" ? PasswordInput : Input;
  return (
    <FormField id={id} label={label} error={error} hint={hint} action={action} optional={optional} className={fieldClassName}>
      <Control {...fieldAria(id, error, hint)} {...register(name)} {...(type === "password" ? {} : { type })} {...input} />
    </FormField>
  );
}
