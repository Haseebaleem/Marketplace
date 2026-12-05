"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { MockPaymentInput, OrderView } from "@marketplace/shared";
import { queryKeys } from "@/constants/query-keys";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";
import { buyerApi } from "../services/buyerApi";

export function useBuyerOrders(page: number, status: string) {
  return useQuery({
    queryKey: queryKeys.orderList(page, status),
    queryFn: () => buyerApi.orders(page, status || undefined),
    placeholderData: (prev) => prev,
  });
}

export function useBuyerOrder(id: string) {
  const qc = useQueryClient();
  const key = queryKeys.order(id);
  const { t, locale } = useI18n();
  const query = useQuery({ queryKey: key, queryFn: async () => (await buyerApi.order(id)).order });

  const updated = (message: string) => ({ order }: { order: OrderView }) => {
    qc.setQueryData(key, order);
    void qc.invalidateQueries({ queryKey: queryKeys.orders });
    if (message) toast.success(t(message));
  };
  const failed = (err: unknown) => {
    toast.error(errorMessage(err));
    void qc.invalidateQueries({ queryKey: key });
  };

  return {
    ...query,
    order: query.data,
    pay: useMutation({ mutationFn: (p: MockPaymentInput) => buyerApi.pay(id, p), onSuccess: updated("Payment successful"), onError: failed }),
    cancel: useMutation({ mutationFn: () => buyerApi.cancel(id), onSuccess: updated("Order cancelled"), onError: failed }),
    /** Sends the buyer to Moyasar's payment page. */
    startPayment: useMutation({
      mutationFn: () => buyerApi.paymentSession(id, locale),
      onSuccess: ({ url }) => {
        window.location.assign(url);
      },
      onError: failed,
    }),
    verifyPayment: useMutation({ mutationFn: () => buyerApi.verifyPayment(id), onSuccess: updated(""), onError: failed }),
    confirmDelivery: useMutation({ mutationFn: () => buyerApi.confirmDelivery(id), onSuccess: updated("Thanks for confirming!"), onError: failed }),
    confirmStore: useMutation({ mutationFn: (subOrderId: string) => buyerApi.confirmStoreDelivery(id, subOrderId), onSuccess: updated("Thanks for confirming!"), onError: failed }),
    cancelStore: useMutation({ mutationFn: (subOrderId: string) => buyerApi.cancelStore(id, subOrderId), onSuccess: updated("Cancelled. That store's amount is on its way back to you."), onError: failed }),
  };
}

export function useBuyerProfile() {
  return useQuery({ queryKey: queryKeys.buyerProfile, queryFn: async () => (await buyerApi.profile()).profile });
}
