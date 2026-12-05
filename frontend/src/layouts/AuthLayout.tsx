import type { ReactNode } from "react";
import { Logo } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { AuthShowcase } from "@/features/auth/components/AuthShowcase";
import { LanguageSwitcher } from "@/components/layout/LocaleSwitchers";

/** Split screen: brand showcase on the left, the form on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
      <AuthShowcase />
      <div className="relative flex flex-col">
        <div className="flex items-center justify-between p-5">
          <div className="lg:hidden"><Logo /></div>
          <div className="ms-auto flex items-center gap-1"><LanguageSwitcher /><ThemeToggle /></div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}
