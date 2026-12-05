"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCartDrawer } from "@/features/cart/hooks/useCartDrawer";

/**
 * The cart lives in a drawer now. Old links to /cart (bookmarks, emails)
 * open the drawer over the catalogue.
 */
export default function CartRedirect() {
  const router = useRouter();
  const openCart = useCartDrawer();
  useEffect(() => {
    openCart(true);
    router.replace("/products");
  }, [openCart, router]);
  return null;
}
