import { ApiError } from "@/lib/api/client";
import type { HostDto } from "@/lib/api/schemas";

/**
 * docs/api-reference.md exposes plan as a string and no dedicated
 * payment-required field. Keep this assumption isolated until the backend
 * contract defines a separate field or key.
 */
export function isPaymentRequired(
  host: Readonly<Pick<HostDto, "plan">>,
): boolean {
  return host.plan.toUpperCase() === "PAYMENT_REQUIRED";
}

export function isPaymentRequiredApiError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.key === "errors.payment.required" || error.status === 402)
  );
}
