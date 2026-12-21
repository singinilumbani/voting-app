import { Suspense } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import StationDetailPage from "./host/stations/[id]/page";

const dynamicRouteFiles = [
  "host/stations/[id]/page.tsx",
  "host/stations/[id]/[tab]/page.tsx",
  "host/stations/[id]/edit/page.tsx",
  "host/stations/new/page.tsx",
  "s/[publicId]/layout.tsx",
  "s/[publicId]/page.tsx",
  "s/[publicId]/ballot/page.tsx",
  "s/[publicId]/results/page.tsx",
  "s/[publicId]/success/page.tsx",
  "s/[publicId]/vote/page.tsx",
  "verify-email/page.tsx",
  "reset-password/page.tsx",
] as const;

describe("dynamic route Suspense boundaries", () => {
  it("wraps StationDetailPage parameter access in Suspense", () => {
    const element = StationDetailPage({
      params: Promise.resolve({ id: "station-1" }),
    });

    expect(element.type).toBe(Suspense);
    expect(element.props.fallback).toBeTruthy();
  });

  it.each(dynamicRouteFiles)(
    "%s does not read URL data outside a Suspense boundary",
    (file) => {
      const source = readFileSync(
        join(process.cwd(), "src/app", file),
        "utf8",
      );

      expect(source).not.toContain("export const instant = false");
      if (
        /await (?:params|searchParams)|\buse\((?:params)\)|use(?:Params|SearchParams)\(/.test(
          source,
        )
      ) {
        expect(source).toContain("<Suspense");
      }
    },
  );
});
