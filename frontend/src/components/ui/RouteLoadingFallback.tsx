import { M3Card, SkeletonLoader } from "@/components/ui/primitives";

type RouteLoadingFallbackProps = Readonly<{
  label: string;
  className: string;
}>;

export function RouteLoadingFallback({
  label,
  className,
}: RouteLoadingFallbackProps) {
  return (
    <main className={className}>
      <M3Card>
        <SkeletonLoader label={label} count={2} />
      </M3Card>
    </main>
  );
}
