"use client";

import { useUiStore } from "@/store/ui.store";

/** Opens or closes the cart drawer from anywhere (header, "Add to cart", checkout). */
export const useCartDrawer = () => useUiStore((s) => s.setCartOpen);
