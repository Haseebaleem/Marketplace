import type { OrderStatus, OrderView, Paginated, SupplierOrderSummary, SupplierProfileResponse } from "@marketplace/shared";
import { apiFetch, toQuery } from "@/services/api-client";

export interface SupplierDashboard {
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  pendingShipments: number;
  revenue: { allTime: string; last30Days: string };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    createdAt: string;
    items: Array<{ id: string; productName: string; quantity: number; productPrice: string; shippedAt: string | null }>;
  }>;
}

export interface SupplierProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: string;
  stock: number;
  active: boolean;
  flagged: boolean;
  flagReason: string | null;
  createdAt: string;
  categoryId: string;
  category: { id: string; name: string; slug: string };
  images: Array<{ id: string; url: string; order: number }>;
}

/** Product fields as the form sends them (numbers already validated). */
export interface ProductFields {
  name: string;
  description: string;
  categoryId: string;
  price: number;
  stock: number;
}

const productFormData = (fields: ProductFields, images: File[]) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, String(v));
  for (const file of images) fd.append("images", file);
  return fd;
};

export const supplierApi = {
  dashboard: () => apiFetch<SupplierDashboard>("/supplier/dashboard"),

  profile: () => apiFetch<{ profile: SupplierProfileResponse }>("/supplier/profile"),
  updateProfile: (fields: { storeName: string; description: string }, logo: File | null) => {
    const fd = new FormData();
    fd.append("storeName", fields.storeName);
    fd.append("description", fields.description);
    if (logo) fd.append("logo", logo);
    return apiFetch<{ profile: SupplierProfileResponse; changed: string[] }>("/supplier/profile", { method: "PATCH", body: fd });
  },

  products: (page = 1, limit = 20) => apiFetch<Paginated<SupplierProduct>>(`/supplier/products${toQuery({ page, limit })}`),
  product: (id: string) => apiFetch<{ product: SupplierProduct }>(`/supplier/products/${id}`),
  createProduct: (fields: ProductFields, images: File[]) =>
    apiFetch<{ product: SupplierProduct }>("/supplier/products", { method: "POST", body: productFormData(fields, images) }),
  updateProduct: (id: string, fields: Partial<ProductFields> & { active?: boolean }) =>
    apiFetch<{ product: SupplierProduct; changed: string[] }>(`/supplier/products/${id}`, { method: "PATCH", body: fields }),
  deleteProduct: (id: string) => apiFetch<{ deleted: true; mode: "soft" | "hard" }>(`/supplier/products/${id}`, { method: "DELETE" }),
  addImages: (id: string, images: File[]) => {
    const fd = new FormData();
    for (const f of images) fd.append("images", f);
    return apiFetch<{ added: Array<{ url: string }> }>(`/supplier/products/${id}/images`, { method: "POST", body: fd });
  },
  removeImage: (id: string, imageId: string) =>
    apiFetch<{ removed: true }>(`/supplier/products/${id}/images/${imageId}`, { method: "DELETE" }),

  orders: (page = 1, status?: string) => apiFetch<Paginated<SupplierOrderSummary>>(`/supplier/orders${toQuery({ page, status })}`),
  order: (id: string) => apiFetch<{ order: OrderView }>(`/supplier/orders/${id}`),
  ship: (id: string, trackingNumber?: string) =>
    apiFetch<{ order: OrderView }>(`/supplier/orders/${id}/ship`, { method: "POST", body: trackingNumber ? { trackingNumber } : {} }),
};
