import type {
  BuyerProfileUpdate,
  BuyerProfileView,
  CheckoutInput,
  Locale,
  PaymentSessionResponse,
  MockPaymentInput,
  OrderSummary,
  OrderView,
  Paginated,
} from "@marketplace/shared";
import { apiFetch, toQuery } from "@/services/api-client";

type OrderResponse = { order: OrderView };

export const buyerApi = {
  checkout: (input: CheckoutInput) => apiFetch<OrderResponse>("/orders/checkout", { method: "POST", body: input }),
  orders: (page = 1, status?: string) => apiFetch<Paginated<OrderSummary>>(`/orders${toQuery({ page, status })}`),
  order: (id: string) => apiFetch<OrderResponse>(`/orders/${id}`),
  pay: (id: string, payment: MockPaymentInput) => apiFetch<OrderResponse>(`/orders/${id}/pay`, { method: "POST", body: payment }),
  cancel: (id: string, notes?: string) => apiFetch<OrderResponse>(`/orders/${id}/cancel`, { method: "POST", body: notes ? { notes } : {} }),
  /** Moyasar: a hosted payment page for this order. */
  paymentSession: (id: string, locale: Locale) =>
    apiFetch<PaymentSessionResponse>(`/orders/${id}/payment-session`, { method: "POST", body: { locale } }),
  /** Back from Moyasar: the API re-reads the payment from the gateway. */
  verifyPayment: (id: string) => apiFetch<OrderResponse>(`/orders/${id}/payment-verify`, { method: "POST" }),
  confirmDelivery: (id: string) => apiFetch<OrderResponse>(`/orders/${id}/confirm-delivery`, { method: "POST" }),

  profile: () => apiFetch<{ profile: BuyerProfileView }>("/buyer/profile"),
  updateProfile: (input: BuyerProfileUpdate) =>
    apiFetch<{ profile: BuyerProfileView; changed: string[] }>("/buyer/profile", { method: "PATCH", body: input }),
};
