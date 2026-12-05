import type { ReactNode } from "react";
import { RoleGuard } from "@/features/auth/components/RoleGuard";

export default function BuyerLayout({ children }: { children: ReactNode }) {
  return <RoleGuard role="BUYER">{children}</RoleGuard>;
}
