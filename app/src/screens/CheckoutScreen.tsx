import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  PaymentMethodType,
  useStripeTerminal,
} from "@stripe/stripe-terminal-react-native";

import { terminalIntent } from "../api";
import { useStore } from "../store";

const SIMULATED_READER =
  process.env.EXPO_PUBLIC_STRIPE_SIMULATED_READER === "true";

// A reader connection can outlive this screen in the navigation stack. Keep
// the account association outside the component so switching vendors can
// safely disconnect and request credentials for the new connected account.
let connectedReaderTenantId: string | null = null;

type CheckoutStage =
  | "initializing"
  | "ready"
  | "discovering"
  | "connecting"
  | "creating"
  | "collecting"
  | "confirming"
  | "success"
  | "error";

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Something went wrong.";
}

function isNetworkUnavailable(error: unknown): boolean {
  const message = errorMessage(error).toLowerCase();
  return (
    error instanceof TypeError ||
    message.includes("network request failed") ||
    message.includes("failed to fetch") ||
    message.includes("could not reach the pos server") ||
    message.includes("internet connection") ||
    message.includes("network is unavailable")
  );
}

async function requestTerminalPermissions(): Promise<void> {
  if (Platform.OS !== "android") return;

  const permissions: Parameters<typeof PermissionsAndroid.requestMultiple>[0] = [
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  ];
  if (Number(Platform.Version) >= 31) {
    permissions.push(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    );
  }

  const results = await PermissionsAndroid.requestMultiple(permissions);
  const denied = permissions.some(
    (permission) => results[permission] !== PermissionsAndroid.RESULTS.GRANTED,
  );
  if (denied) {
    throw new Error(
      "Tap to Pay permissions are required. Enable Nearby devices and Location in Settings, then try again.",
    );
  }
}

export function CheckoutScreen() {
  const {
    selectedTenant,
    locationId,
    cartItems,
    totalCents,
    catalog,
    clearCart,
  } = useStore();

  const firstReaderRef = useRef<any>(null);
  const readerWaiterRef = useRef<((reader: any | null) => void) | null>(null);
  const activeIntentRef = useRef<any>(null);
  const activeIntentCollectedRef = useRef(false);
  const activeIntentOfflineRef = useRef(false);
  const initializedRef = useRef(false);
  const connectedTenantRef = useRef<string | null>(null);
  const processingRef = useRef(false);

  const {
    initialize,
    discoverReaders,
    connectReader,
    disconnectReader,
    clearCachedCredentials,
    connectedReader,
    retrievePaymentIntent,
    createPaymentIntent,
    collectPaymentMethod,
    confirmPaymentIntent,
    getOfflineStatus,
  } = useStripeTerminal({
    onUpdateDiscoveredReaders(readers) {
      const firstReader = readers[0] ?? null;
      firstReaderRef.current = firstReader;
      if (firstReader && readerWaiterRef.current) {
        readerWaiterRef.current(firstReader);
        readerWaiterRef.current = null;
      }
    },
  });

  const [stage, setStage] = useState<CheckoutStage>("initializing");
  const [status, setStatus] = useState("Preparing Tap to Pay…");
  const [error, setError] = useState<string | null>(null);
  const [connectedLabel, setConnectedLabel] = useState<string | null>(null);
  const [offlineLabel, setOfflineLabel] = useState<string | null>(null);

  const cartFingerprint = useMemo(
    () =>
      cartItems
        .map(({ product, quantity }) => `${product.id}:${quantity}`)
        .join("|"),
    [cartItems],
  );

  useEffect(() => {
    activeIntentRef.current = null;
    activeIntentCollectedRef.current = false;
    activeIntentOfflineRef.current = false;
  }, [cartFingerprint]);

  useEffect(() => {
    let cancelled = false;

    async function prepareTerminal() {
      setStage("initializing");
      setStatus("Checking device permissions…");
      try {
        await requestTerminalPermissions();
        setStatus("Initializing Stripe Terminal…");
        const { error: initializeError } = await initialize();
        if (initializeError) throw initializeError;
        initializedRef.current = true;
        if (!cancelled) {
          setStage("ready");
          setStatus("Tap to Pay is ready.");
        }
      } catch (caught) {
        if (!cancelled) {
          setError(errorMessage(caught));
          setStage("error");
          setStatus("Terminal setup failed.");
        }
      }
    }

    void prepareTerminal();
    return () => {
      cancelled = true;
      readerWaiterRef.current?.(null);
      readerWaiterRef.current = null;
    };
  }, [initialize]);

  useEffect(() => {
    if (connectedReader) {
      setConnectedLabel(connectedReader.label || "Tap to Pay on this device");
    } else {
      setConnectedLabel(null);
    }
  }, [connectedReader]);

  const waitForReader = useCallback(async () => {
    if (firstReaderRef.current) return firstReaderRef.current;

    return new Promise<any | null>((resolve) => {
      const timeout = setTimeout(() => {
        if (readerWaiterRef.current) readerWaiterRef.current = null;
        resolve(null);
      }, 12_000);

      readerWaiterRef.current = (reader) => {
        clearTimeout(timeout);
        resolve(reader);
      };
    });
  }, []);

  const ensureConnected = useCallback(async () => {
    if (!selectedTenant) throw new Error("Select a vendor first.");
    if (!locationId) {
      throw new Error("This vendor needs a Stripe Terminal Location ID.");
    }
    if (!initializedRef.current) {
      setStage("initializing");
      setStatus("Preparing Stripe Terminal…");
      await requestTerminalPermissions();
      const { error: initializeError } = await initialize();
      if (initializeError) throw initializeError;
      initializedRef.current = true;
    }
    if (
      connectedReader &&
      connectedReaderTenantId === selectedTenant.id
    ) {
      return connectedReader;
    }
    if (connectedReader) {
      setStatus("Switching the reader to this vendor…");
      const disconnectResult = await disconnectReader();
      if (disconnectResult?.error) throw disconnectResult.error;
      const credentialResult = await clearCachedCredentials();
      if (credentialResult.error) throw credentialResult.error;
      connectedReaderTenantId = null;
      connectedTenantRef.current = null;
    }

    firstReaderRef.current = null;
    setStage("discovering");
    setStatus("Looking for Tap to Pay on this device…");
    const discoveryPromise = waitForReader();
    const { error: discoveryError } = await discoverReaders({
      discoveryMethod: "tapToPay",
      simulated: SIMULATED_READER,
    });
    if (discoveryError) throw discoveryError;

    const reader = firstReaderRef.current ?? (await discoveryPromise);
    if (!reader) {
      throw new Error(
        "No Tap to Pay reader was found. Confirm this is a supported physical device and try again.",
      );
    }

    setStage("connecting");
    setStatus("Connecting securely to Tap to Pay…");
    const { reader: connected, error: connectionError } = await connectReader({
      discoveryMethod: "tapToPay",
      reader,
      locationId,
      merchantDisplayName: selectedTenant.name,
      tosAcceptancePermitted: true,
      autoReconnectOnUnexpectedDisconnect: true,
    });
    if (connectionError) throw connectionError;
    if (!connected) throw new Error("Tap to Pay did not return a connected reader.");

    connectedTenantRef.current = selectedTenant.id;
    connectedReaderTenantId = selectedTenant.id;
    setConnectedLabel(connected.label || "Tap to Pay on this device");
    return connected;
  }, [
    connectReader,
    connectedReader,
    clearCachedCredentials,
    disconnectReader,
    discoverReaders,
    initialize,
    locationId,
    selectedTenant,
    waitForReader,
  ]);

  const createIntentForCart = useCallback(async () => {
    if (!selectedTenant) throw new Error("Select a vendor first.");

    setStage("creating");
    setStatus("Creating a secure payment…");
    try {
      const serverIntent = await terminalIntent(
        selectedTenant.id,
        cartItems.map(({ product, quantity }) => ({
          productId: product.id,
          quantity,
        })),
      );
      const { paymentIntent, error: retrieveError } =
        await retrievePaymentIntent(serverIntent.clientSecret);
      if (retrieveError) throw retrieveError;
      if (!paymentIntent) throw new Error("Stripe did not return the payment.");
      activeIntentOfflineRef.current = false;
      setOfflineLabel(null);
      return paymentIntent;
    } catch (caught) {
      if (!isNetworkUnavailable(caught)) throw caught;

      const feePercent = Number(catalog?.platform?.applicationFeePercent);
      const currency = catalog?.platform?.currency?.toLowerCase();
      if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 100) {
        throw new Error(
          "The cached catalog is missing a valid platform fee, so an offline charge cannot be created safely.",
        );
      }
      if (!currency) {
        throw new Error(
          "The cached catalog is missing its currency, so an offline charge cannot be created safely.",
        );
      }

      setStatus("No network. Creating an encrypted offline payment…");
      const description = cartItems
        .map(({ product, quantity }) =>
          quantity > 1 ? `${product.name} x${quantity}` : product.name,
        )
        .join(", ");
      const applicationFeeAmount = Math.round(
        (totalCents * feePercent) / 100,
      );
      const { paymentIntent, error: createError } = await createPaymentIntent({
        amount: totalCents,
        currency,
        paymentMethodTypes: [PaymentMethodType.CardPresent],
        applicationFeeAmount,
        metadata: { tenant_id: selectedTenant.id },
        description,
        offlineBehavior: "prefer_online",
      });
      if (createError) throw createError;
      if (!paymentIntent) {
        throw new Error("Stripe did not create the offline payment.");
      }
      activeIntentOfflineRef.current = true;
      setOfflineLabel(
        "Offline payment: encrypted on this device and awaiting automatic forwarding.",
      );
      return paymentIntent;
    }
  }, [
    catalog,
    cartItems,
    createPaymentIntent,
    retrievePaymentIntent,
    selectedTenant,
    totalCents,
  ]);

  const handlePayment = useCallback(async () => {
    if (processingRef.current || !cartItems.length || totalCents <= 0) return;

    processingRef.current = true;
    setError(null);
    try {
      await ensureConnected();

      let paymentIntent = activeIntentRef.current;
      if (!paymentIntent) {
        paymentIntent = await createIntentForCart();
        activeIntentRef.current = paymentIntent;
      }

      if (!activeIntentCollectedRef.current) {
        setStage("collecting");
        setStatus("Ask the customer to hold their card near the device…");
        const { paymentIntent: collected, error: collectError } =
          await collectPaymentMethod({ paymentIntent });
        if (collectError) throw collectError;
        if (!collected) throw new Error("Stripe did not collect a payment method.");
        paymentIntent = collected;
        activeIntentRef.current = collected;
        activeIntentCollectedRef.current = true;
      }

      setStage("confirming");
      setStatus("Confirming payment…");
      const { paymentIntent: confirmed, error: confirmError } =
        await confirmPaymentIntent({ paymentIntent });
      if (confirmError) throw confirmError;
      if (!confirmed) throw new Error("Stripe did not confirm the payment.");

      activeIntentRef.current = null;
      activeIntentCollectedRef.current = false;
      const acceptedOffline = activeIntentOfflineRef.current;
      activeIntentOfflineRef.current = false;
      setStage("success");
      setStatus(
        acceptedOffline
          ? "Payment accepted offline. Keep the app installed until it forwards."
          : "Payment complete.",
      );
      clearCart();
      Alert.alert("Payment accepted", "The cart has been cleared.");
    } catch (caught) {
      setError(errorMessage(caught));
      setStage("error");
      setStatus("Payment was not completed. It is safe to retry.");
    } finally {
      processingRef.current = false;
    }
  }, [
    cartItems.length,
    clearCart,
    collectPaymentMethod,
    confirmPaymentIntent,
    createIntentForCart,
    ensureConnected,
    totalCents,
  ]);

  const checkOfflineQueue = useCallback(async () => {
    setError(null);
    try {
      const result: any = await getOfflineStatus();
      if (result?.error) throw result.error;
      const payload = result?.offlineStatus ?? result?.result ?? result;
      const queued =
        payload?.pendingPaymentCount ??
        payload?.offlinePaymentsCount ??
        payload?.sdk?.offlinePaymentsCount;
      setOfflineLabel(
        Number.isFinite(queued)
          ? `${queued} offline payment${queued === 1 ? "" : "s"} awaiting forwarding.`
          : "Offline queue status refreshed.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, [getOfflineStatus]);

  const busy = [
    "initializing",
    "discovering",
    "connecting",
    "creating",
    "collecting",
    "confirming",
  ].includes(stage);

  const currencyCode = catalog?.platform.currency || "USD";
  const formatCurrency = (amountCents: number) => {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: currencyCode,
      }).format(amountCents / 100);
    } catch {
      return `${currencyCode} ${(amountCents / 100).toFixed(2)}`;
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.eyebrow}>NATIVE TAP TO PAY</Text>
      <Text style={styles.title}>Checkout</Text>

      <View style={styles.card}>
        {cartItems.map(({ product, quantity }) => (
          <View key={product.id} style={styles.lineItem}>
            <View style={styles.itemText}>
              <Text style={styles.itemName}>{product.name}</Text>
              <Text style={styles.itemQuantity}>Quantity {quantity}</Text>
            </View>
            <Text style={styles.itemPrice}>
              {formatCurrency(Math.round(product.price * 100) * quantity)}
            </Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.total}>{formatCurrency(totalCents)}</Text>
        </View>
      </View>

      <View style={styles.statusCard}>
        {busy ? <ActivityIndicator color="#1d4ed8" /> : null}
        <View style={styles.statusText}>
          <Text style={styles.statusTitle}>{status}</Text>
          <Text style={styles.statusDetail}>
            {connectedLabel ? `Connected: ${connectedLabel}` : "Reader not connected yet"}
          </Text>
          {offlineLabel ? (
            <Text style={styles.offlineText}>{offlineLabel}</Text>
          ) : null}
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        accessibilityRole="button"
        disabled={busy || !cartItems.length || totalCents <= 0}
        onPress={handlePayment}
        style={({ pressed }) => [
          styles.payButton,
          (busy || !cartItems.length || totalCents <= 0) && styles.buttonDisabled,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text style={styles.payButtonText}>
          {stage === "error" ? "Retry payment" : "Accept card payment"}
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={checkOfflineQueue}
        style={({ pressed }) => [
          styles.secondaryButton,
          busy && styles.buttonDisabled,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text style={styles.secondaryButtonText}>Check offline queue</Text>
      </Pressable>

      <Text style={styles.note}>
        Offline card payments carry approval risk and must remain on this device until
        Stripe forwards them. Never delete the app or sign out while payments are queued.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 40,
    backgroundColor: "#f7f8fa",
  },
  eyebrow: {
    marginTop: 8,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  title: {
    marginTop: 6,
    marginBottom: 22,
    color: "#111827",
    fontSize: 34,
    fontWeight: "800",
  },
  card: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#d8dee8",
  },
  lineItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  itemText: { flex: 1 },
  itemName: { color: "#111827", fontSize: 16, fontWeight: "700" },
  itemQuantity: { marginTop: 3, color: "#667085", fontSize: 13 },
  itemPrice: { color: "#111827", fontSize: 16, fontWeight: "700" },
  totalRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 10,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#d8dee8",
  },
  totalLabel: { color: "#475467", fontSize: 16, fontWeight: "700" },
  total: { color: "#111827", fontSize: 28, fontWeight: "800" },
  statusCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#eaf1ff",
  },
  statusText: { flex: 1 },
  statusTitle: { color: "#162b53", fontSize: 15, fontWeight: "700" },
  statusDetail: { marginTop: 4, color: "#475467", fontSize: 13 },
  offlineText: { marginTop: 7, color: "#8a4b08", fontSize: 13, fontWeight: "600" },
  error: {
    marginTop: 14,
    padding: 13,
    borderRadius: 12,
    overflow: "hidden",
    color: "#991b1b",
    backgroundColor: "#fee2e2",
    fontWeight: "600",
  },
  payButton: {
    alignItems: "center",
    marginTop: 20,
    paddingVertical: 17,
    borderRadius: 14,
    backgroundColor: "#1d4ed8",
  },
  payButtonText: { color: "#ffffff", fontSize: 17, fontWeight: "800" },
  secondaryButton: {
    alignItems: "center",
    marginTop: 10,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#c6cfdd",
    backgroundColor: "#ffffff",
  },
  secondaryButtonText: { color: "#344054", fontSize: 15, fontWeight: "700" },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.78 },
  note: {
    marginTop: 16,
    color: "#667085",
    fontSize: 12,
    lineHeight: 18,
  },
});
