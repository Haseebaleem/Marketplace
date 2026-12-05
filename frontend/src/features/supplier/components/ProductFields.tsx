"use client";

import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import type { z } from "zod";
import type { productCreateBodySchema } from "@marketplace/shared";
import { SelectField } from "@/components/forms/SelectField";
import { TextField } from "@/components/forms/TextField";
import { TextareaField } from "@/components/forms/TextareaField";
import { queryKeys } from "@/constants/query-keys";
import { fetchCategories } from "@/features/catalog/services/catalogApi";
import { flattenCategories } from "@/features/catalog/utils/categories";
import { useI18n } from "@/i18n/I18nProvider";

export type ProductFormInput = z.input<typeof productCreateBodySchema>;

/** Name, description, category, price and stock: shared by the create and edit forms. */
export function ProductFields({ register, control, errors }: {
  register: UseFormRegister<ProductFormInput>;
  control: Control<ProductFormInput>;
  errors: FieldErrors<ProductFormInput>;
}) {
  const categories = useQuery({ queryKey: queryKeys.categories, queryFn: async () => (await fetchCategories()).categories, staleTime: 5 * 60_000 });
  const { t } = useI18n();
  const options = categories.data ? flattenCategories(categories.data, "id", t) : [];
  return (
    <div className="space-y-4">
      <TextField name="name" label={t("Name")} register={register} error={errors.name?.message} />
      <TextareaField name="description" label={t("Description")} rows={5} register={register} error={errors.description?.message} hint={t("At least 10 characters.")} />
      <SelectField name="categoryId" control={control} label={t("Category")} options={options} placeholder={categories.isLoading ? t("Loading categories…") : t("Choose a category")} />
      <div className="grid grid-cols-2 gap-4">
        <TextField name="price" label={t("Price (SAR, incl. VAT)")} type="number" step="0.01" min="0" inputMode="decimal" className="num" register={register} error={errors.price?.message} />
        <TextField name="stock" label={t("Stock")} type="number" step="1" min="0" inputMode="numeric" className="num" register={register} error={errors.stock?.message} />
      </div>
    </div>
  );
}
