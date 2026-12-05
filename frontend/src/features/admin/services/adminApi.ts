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
  InvoiceSummary,
  InvoiceView,
  Paginated,
  PayoutBalance,
  PayoutView,
} from "@marketplace/shared";
import { env } from "@/config/env";
import { apiFetch, toQuery } from "@/services/api-client";
import { tokenStore } from "@/services/token-store";

export type ListParams = Record<string, string | number | boolean | undefined>;
type OrderResponse = { order: OrderView };

export const adminApi = {
  payoutBalances: () => apiFetch<{ holdDays: number; balances: PayoutBalance[] }>("/admin/payouts"),
  recordPayout: (body: { supplierId: string; reference: string; note?: string }) =>
    apiFetch<{ payout: PayoutView }>("/admin/payouts", { method: "POST", body }),
  payoutHistory: (params: ListParams) => apiFetch<Paginated<PayoutView>>(`/admin/payouts/history${toQuery(params)}`),
  payout: (id: string) => apiFetch<{ payout: PayoutView }>(`/admin/payouts/${id}`),

  invoices: (params: ListParams) => apiFetch<Paginated<InvoiceSummary>>(`/admin/invoices${toQuery(params)}`),
  invoice: (id: string) => apiFetch<{ invoice: InvoiceView }>(`/admin/invoices/${id}`),
  /** Saves the invoice's UBL 2.1 XML (an authenticated download). */
  downloadInvoiceXml: async (id: string, number: string) => {
    const token = tokenStore.get();
    const res = await fetch(`${env.API_URL}/admin/invoices/${id}/xml`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error("Download failed");
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: `${number}.xml` });
    a.click();
    URL.revokeObjectURL(url);
  },
  backfillInvoices: () => apiFetch<{ ok: true }>("/admin/invoices/backfill", { method: "POST" }),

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
  /** One store's part of the order. */
  setSubOrderStatus: (id: string, subOrderId: string, status: OrderStatus, notes?: string) =>
    apiFetch<OrderResponse>(`/admin/orders/${id}/stores/${subOrderId}/status`, { method: "POST", body: { status, ...(notes ? { notes } : {}) } }),
  refundSubOrder: (id: string, subOrderId: string, notes?: string) =>
    apiFetch<OrderResponse>(`/admin/orders/${id}/stores/${subOrderId}/refund`, { method: "POST", body: notes ? { notes } : {} }),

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
