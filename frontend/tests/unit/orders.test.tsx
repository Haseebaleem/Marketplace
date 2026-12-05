import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MOCK_DECLINE_CARD, orderStatusSchema } from "@marketplace/shared";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { PaymentForm } from "@/features/orders/components/PaymentForm";
import { ORDER_STATUS_LABEL, ORDER_STATUS_OPTIONS } from "@/features/orders/utils/status";
import { renderI18n } from "../render";

describe("order status", () => {
  it("has a label for every status the backend knows", () => {
    for (const s of orderStatusSchema.options) expect(ORDER_STATUS_LABEL[s]).toBeTruthy();
    expect(ORDER_STATUS_OPTIONS).toHaveLength(orderStatusSchema.options.length + 1);
  });

  it("shows the status as text, not colour alone", () => {
    renderI18n(<OrderStatusBadge status="PENDING" />);
    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
  });

  it("shows the status in Arabic", () => {
    renderI18n(<OrderStatusBadge status="PENDING" />, "ar");
    expect(screen.getByText("بانتظار الدفع")).toBeInTheDocument();
  });
});

describe("PaymentForm", () => {
  it("validates the card before paying", async () => {
    const onPay = vi.fn();
    renderI18n(<PaymentForm amount="$10.00" pending={false} onPay={onPay} />);
    await userEvent.click(screen.getByRole("button", { name: /pay \$10\.00/i }));
    expect(await screen.findByText("Card number must be 16 digits")).toBeInTheDocument();
    expect(onPay).not.toHaveBeenCalled();
  });

  it("fills the test card and submits normalised digits", async () => {
    const onPay = vi.fn();
    renderI18n(<PaymentForm amount="$10.00" pending={false} onPay={onPay} />);
    await userEvent.click(screen.getByRole("button", { name: /use the test card/i }));
    await userEvent.click(screen.getByRole("button", { name: /pay \$10\.00/i }));
    await vi.waitFor(() => expect(onPay).toHaveBeenCalledTimes(1));
    expect(onPay.mock.calls[0]?.[0]).toEqual({ cardNumber: "4242424242424242", expiry: "12/30", cvc: "123" });
  });

  it("mentions the decline card", () => {
    renderI18n(<PaymentForm amount="$1.00" pending={false} onPay={() => {}} />);
    expect(screen.getByText(new RegExp(`${MOCK_DECLINE_CARD} is always declined`))).toBeInTheDocument();
  });
});
