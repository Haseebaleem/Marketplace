"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/I18nProvider";

export function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const t = useT();
  const fromUrl = pathname === "/products" ? (params.get("search") ?? "") : "";
  const [value, setValue] = useState(fromUrl);
  const [lastUrlValue, setLastUrlValue] = useState(fromUrl);
  // Follow the URL (back button, "clear filters") without an effect.
  if (fromUrl !== lastUrlValue) {
    setLastUrlValue(fromUrl);
    setValue(fromUrl);
  }

  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        router.push(q ? `/products?search=${encodeURIComponent(q)}` : "/products");
      }}
    >
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("Search products…")}
        className="h-9 ps-9"
        aria-label={t("Search products")}
      />
    </form>
  );
}
