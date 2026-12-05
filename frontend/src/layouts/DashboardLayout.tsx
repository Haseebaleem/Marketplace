import type { ReactNode } from "react";
import type { NavArea } from "@/constants/navigation";
import { MobileNav } from "@/components/layout/MobileNav";
import { Sidebar } from "@/components/layout/sidebar/Sidebar";
import { Topbar } from "@/components/layout/topbar/Topbar";
import { GuidedTour } from "@/features/tour/GuidedTour";

/** Sidebar + topbar shell shared by the seller and admin areas. */
export function DashboardLayout({ nav, title, children }: { nav: NavArea; title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar nav={nav} area={title} />
      <MobileNav nav={nav} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar title={title} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
      <GuidedTour />
    </div>
  );
}
