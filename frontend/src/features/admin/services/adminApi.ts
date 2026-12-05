import type {
  AdminCategoryRow,
  AdminDashboard,
  AdminProductRow,
  AdminReviewView,
  AdminUserRow,
  ContactMessageView,
  AuditLogRow,
  OrderStatus,
  OrderSummary,
  OrderView,
  Paginated,
} from "@marketplace/shared";
import { apiFetch, toQuery } from "@/services/api-client";

export type ListParams = Record<string, string | number | boolean | undefined>;
type OrderResponse = { order: OrderView };

export const adminApi = {
  dashboard: () => apiFetch<AdminDashboard>("/admin/dashboard"),

  users: (params: ListParams) => apiFetch<Paginated<AdminUserRow>>(`/admin/users${toQuery(params)}`),
  setSuspension: (id: string, suspended: boolean, reason?: string) =>
    apiFetch<{ changed: boolean }>(`/admin/users/${id}/suspension`, { method: "PATCH", body: { suspended, ...(reason ? { reason } : {}) } }),

  products: (params: ListParams) => apiFetch<Paginated<AdminProductRow>>(`/admin/products${toQuery(params)}`),
  flagProduct: (id: string, reason: string) => apiFetch(`/admin/products/${id}/flag`, { method: "POST", body: { reason } }),
  unflagProduct: (id: string) => apiFetch(`/admin/products/${id}/unflag`, { method: "POST" }),
  removeProduct: (id: string, reason?: string) =>
    apiFetch<{ deleted: true; mode: "soft" | "hard" }>(`/admin/products/${id}`, { method: "DELETE", body: reason ? { reason } : {} }),

  orders: (params: ListParams) => apiFetch<Paginated<OrderSummary>>(`/admin/orders${toQuery(params)}`),
  order: (id: string) => apiFetch<OrderResponse>(`/admin/orders/${id}`),
  setOrderStatus: (id: string, status: OrderStatus, notes?: string) =>
    apiFetch<OrderResponse>(`/admin/orders/${id}/status`, { method: "POST", body: { status, ...(notes ? { notes } : {}) } }),
  refundOrder: (id: string, notes?: string) =>
    apiFetch<OrderResponse>(`/admin/orders/${id}/refund`, { method: "POST", body: notes ? { notes } : {} }),

  categories: () => apiFetch<{ categories: AdminCategoryRow[] }>("/admin/categories"),
  createCategory: (name: string, parentId: string | null) => apiFetch("/admin/categories", { method: "POST", body: { name, parentId } }),
  updateCategory: (id: string, body: { name?: string; parentId?: string | null }) =>
    apiFetch(`/admin/categories/${id}`, { method: "PATCH", body }),
  deleteCategory: (id: string) => apiFetch(`/admin/categories/${id}`, { method: "DELETE" }),

  auditLogs: (params: ListParams) => apiFetch<Paginated<AuditLogRow> & { actions: string[] }>(`/admin/audit-logs${toQuery(params)}`),

  reviews: (params: ListParams) => apiFetch<Paginated<AdminReviewView>>(`/admin/reviews${toQuery(params)}`),
  setReviewHidden: (id: string, hidden: boolean) => apiFetch(`/admin/reviews/${id}`, { method: "PATCH", body: { hidden } }),

  messages: (params: ListParams) => apiFetch<Paginated<ContactMessageView> & { openCount: number }>(`/admin/messages${toQuery(params)}`),
  setMessageResolved: (id: string, resolved: boolean) => apiFetch(`/admin/messages/${id}`, { method: "PATCH", body: { resolved } }),
};
