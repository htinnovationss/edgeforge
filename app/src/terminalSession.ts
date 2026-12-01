import { connectionToken } from "./api";

let selectedTenantId: string | null = null;

/** Keep Stripe's provider callback in sync with the vendor selected in context. */
export function setTerminalTenant(tenantId: string | null): void {
  selectedTenantId = tenantId;
}

export function getTerminalTenant(): string | null {
  return selectedTenantId;
}

/**
 * Stripe calls this callback whenever it needs a short-lived token. Tokens must
 * never be cached; the Worker creates each one on the selected Connect account.
 */
export async function tokenProvider(): Promise<string> {
  if (!selectedTenantId) {
    throw new Error("Select a vendor before connecting a payment reader.");
  }
  return connectionToken(selectedTenantId);
}

