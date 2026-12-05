"use client";

import { usePathname } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useT } from "@/i18n/I18nProvider";
import { findTour } from "./tours";
import { setToursOff, useTourStore } from "./tour.store";

/** "?" in the top bar: replays this page's tour. */
export function TourButton() {
  const pathname = usePathname();
  const start = useTourStore((s) => s.start);
  const t = useT();
  const tour = findTour(pathname);
  if (!tour) return null;
  return (
    <Tooltip content={t("Show me around this page")}>
      <Button
        variant="ghost"
        size="icon"
        data-tour="help"
        aria-label={t("Show me around this page")}
        onClick={() => {
          setToursOff(false);
          start(tour);
        }}
      >
        <CircleHelp />
      </Button>
    </Tooltip>
  );
}
