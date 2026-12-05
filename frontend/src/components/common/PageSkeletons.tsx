import { Skeleton } from "@/components/ui/skeleton";

/**
 * Placeholders shown by loading.tsx while a page renders on the server, so a
 * click gives instant feedback instead of a frozen page. No text, so they
 * need no translation.
 */
const Busy = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div role="status" aria-busy="true" className={className}>{children}</div>
);

export const ProductGridSkeleton = ({ count = 8 }: { count?: number }) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="space-y-2">
        <Skeleton className="aspect-square rounded-2xl" />
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-5 w-1/4" />
      </div>
    ))}
  </div>
);

/** Static pages, home and anything else in the shop. */
export const ShopPageSkeleton = () => (
  <Busy>
    <div className="border-b bg-sidebar">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-12 sm:px-6 sm:py-16">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-10 w-2/3 max-w-xl" />
        <Skeleton className="h-5 w-1/2 max-w-md" />
      </div>
    </div>
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <ProductGridSkeleton />
    </div>
  </Busy>
);

export const BrowseSkeleton = () => (
  <Busy className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
    <Skeleton className="mb-2 h-3 w-32" />
    <Skeleton className="mb-8 h-8 w-64" />
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <div className="hidden space-y-3 lg:block">
        {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
      </div>
      <ProductGridSkeleton count={12} />
    </div>
  </Busy>
);

export const ProductSkeleton = () => (
  <Busy className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
    <Skeleton className="mb-6 h-3 w-48" />
    <div className="grid gap-10 lg:grid-cols-2">
      <Skeleton className="aspect-square rounded-3xl" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    </div>
  </Busy>
);

/** Account, cart and order pages. */
export const ListPageSkeleton = () => (
  <Busy className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6">
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-4 w-72" />
    {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
  </Busy>
);

/** Seller centre and admin console content area. */
export const DashboardSkeleton = () => (
  <Busy className="space-y-6">
    <div className="space-y-2">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80" />
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
    </div>
    <Skeleton className="h-72 w-full rounded-xl" />
  </Busy>
);
