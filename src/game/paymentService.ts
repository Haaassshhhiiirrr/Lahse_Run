import { formatLocalPrice, RealMoneyProduct } from './storeCatalog';
import { PaymentStatus, PurchaseRecord, StoreRegion } from './types';

export interface PaymentAvailability {
  liveEnabled: boolean;
  provider: 'stripe' | 'razorpay' | 'unconfigured';
  statusLabel: string;
  setupNotice: string;
}

export interface CheckoutResult {
  status: PaymentStatus;
  record: PurchaseRecord;
  message: string;
  checkoutUrl?: string;
}

export interface RestoreResult {
  ok: boolean;
  status: PaymentStatus;
  restoredCount: number;
  message: string;
}

/**
 * Checks whether a real backend payment endpoint is configured.
 * SECURITY GUARANTEE:
 * - No secret keys or payment tokens are stored in frontend code.
 * - Real-money purchases remain DISABLED until a server verifies provider credentials.
 */
export async function getPaymentAvailability(): Promise<PaymentAvailability> {
  try {
    const res = await fetch('/api/store/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return getUnconfiguredAvailability();
    }
    const data = (await res.json()) as {
      liveEnabled?: boolean;
      provider?: string;
      message?: string;
    };
    if (data.liveEnabled && (data.provider === 'stripe' || data.provider === 'razorpay')) {
      return {
        liveEnabled: true,
        provider: data.provider,
        statusLabel: `${data.provider === 'razorpay' ? 'Razorpay' : 'Stripe'} Verified`,
        setupNotice: 'Payments are processed securely on our server and verified before delivery.',
      };
    }
    return getUnconfiguredAvailability(data.message);
  } catch {
    return getUnconfiguredAvailability();
  }
}

function getUnconfiguredAvailability(customMessage?: string): PaymentAvailability {
  return {
    liveEnabled: false,
    provider: 'unconfigured',
    statusLabel: 'Checkout Setup Required',
    setupNotice:
      customMessage ??
      'Real-money purchases are safely disabled until a payment provider (Stripe or Razorpay) and server-side receipt verification are configured. No charges are made and no items are credited client-side.',
  };
}

/**
 * Starts a server-validated checkout session.
 * IMPORTANT: Never credits coins, Rhythm Notes, bundles, or unlocks on the client.
 * Returns a PurchaseRecord reflecting the honest status ('not_configured', 'pending', 'failed', 'cancelled').
 */
export async function requestRealMoneyCheckout(
  product: RealMoneyProduct,
  region: StoreRegion,
): Promise<CheckoutResult> {
  const now = Date.now();
  const baseRecord: Omit<PurchaseRecord, 'status' | 'provider' | 'summary'> = {
    id: `tx_${now}_${Math.floor(Math.random() * 10000)}`,
    productId: product.id,
    productName: product.name,
    category: product.category,
    amountDisplay: formatLocalPrice(product, region),
    currencyCode: region,
    createdAt: now,
  };

  try {
    const res = await fetch('/api/store/checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        productId: product.id,
        sku: product.sku,
        region,
      }),
    });

    if (!res.ok) {
      const msg =
        res.status === 404 || res.status === 503
          ? 'Payment server endpoint is not configured yet. Real purchases are disabled.'
          : 'Checkout could not be started right now. Please try again later.';
      return {
        status: 'not_configured',
        message: msg,
        record: {
          ...baseRecord,
          status: 'not_configured',
          provider: 'unconfigured',
          summary: msg,
        },
      };
    }

    const payload = (await res.json()) as {
      status?: PaymentStatus;
      provider?: string;
      checkoutUrl?: string;
      message?: string;
    };

    const status: PaymentStatus = payload.status ?? 'pending';
    const message =
      payload.message ??
      (status === 'pending'
        ? 'Checkout session created. Items unlock only after verified payment confirmation.'
        : 'Payment could not be verified.');

    return {
      status,
      checkoutUrl: payload.checkoutUrl,
      message,
      record: {
        ...baseRecord,
        status,
        provider: payload.provider ?? 'server',
        summary: message,
      },
    };
  } catch {
    const msg =
      'Real-money checkout is not live yet because no payment server is connected. Zero charges were made.';
    return {
      status: 'not_configured',
      message: msg,
      record: {
        ...baseRecord,
        status: 'not_configured',
        provider: 'unconfigured',
        summary: msg,
      },
    };
  }
}

/**
 * Integration-ready hook for restoring previously verified purchases from server/store receipts.
 */
export async function restoreVerifiedPurchases(): Promise<RestoreResult> {
  try {
    const res = await fetch('/api/store/restore', {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return {
        ok: false,
        status: 'not_configured',
        restoredCount: 0,
        message:
          'Purchase restoration requires an active payment backend and player account connection.',
      };
    }
    const data = (await res.json()) as {
      restoredCount?: number;
      message?: string;
    };
    return {
      ok: true,
      status: 'verified',
      restoredCount: typeof data.restoredCount === 'number' ? data.restoredCount : 0,
      message: data.message ?? 'Checked verified receipts on server.',
    };
  } catch {
    return {
      ok: false,
      status: 'not_configured',
      restoredCount: 0,
      message:
        'Restore purchases will activate once your account backend and payment provider are configured.',
    };
  }
}
