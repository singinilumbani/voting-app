"use client";

import dynamic from "next/dynamic";

const OfflineBanner = dynamic(
  () =>
    import("./OfflineBanner").then((module) => module.OfflineBanner),
  { ssr: false },
);

export function LazyGlobalDialogs() {
  return <OfflineBanner />;
}
