import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import {
  isPaymentRequired,
  isPaymentRequiredApiError,
} from "./payment-required";

describe("payment-required logic", () => {
  it("uses the documented host plan assumption in one place", () => {
    expect(isPaymentRequired({ plan: "PAYMENT_REQUIRED" })).toBe(true);
    expect(isPaymentRequired({ plan: "FREE" })).toBe(false);
  });

  it("recognizes the payment-required API key and HTTP 402", () => {
    expect(
      isPaymentRequiredApiError(
        new ApiError({
          key: "errors.payment.required",
          status: 409,
        }),
      ),
    ).toBe(true);
    expect(
      isPaymentRequiredApiError(
        new ApiError({
          key: "errors.internal",
          status: 402,
        }),
      ),
    ).toBe(true);
    expect(
      isPaymentRequiredApiError(
        new ApiError({
          key: "errors.internal",
          status: 500,
        }),
      ),
    ).toBe(false);
  });
});
