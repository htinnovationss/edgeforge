import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { acceptTos as apiAcceptTos, catalog as fetchCatalog } from './api';
import { TOS_VERSION } from './config';
import {
  getDeviceTokenSync,
  loadDeviceToken,
  setDeviceToken as persistDeviceToken,
} from './deviceAuth';
import { getTerminalTenant, setTerminalTenant } from './terminalSession';
import type { CartItem, Catalog, Product, Tenant } from './types';

const CATALOG_KEY = '@remote-pos/catalog-v1';
const SESSION_KEY = '@remote-pos/session-v1';
const TOS_KEY = '@remote-pos/tos-accepted-version-v1';

type StoredCartItem = { productId: string; quantity: number };
type StoredSession = {
  selectedTenantId: string | null;
  locations: Record<string, string>;
  cartTenantId: string | null;
  cart: StoredCartItem[];
};

type StoreValue = {
  catalog: Catalog | null;
  selectedTenant: Tenant | null;
  locationId: string;
  cartItems: CartItem[];
  totalCents: number;
  itemCount: number;
  isLoading: boolean;
  isOffline: boolean;
  error: string | null;
  deviceToken: string;
  saveDeviceToken: (token: string) => Promise<void>;
  tosAccepted: boolean;
  acceptTos: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  selectTenant: (tenantId: string, locationId?: string) => void;
  setLocationId: (locationId: string) => void;
  addToCart: (product: Product, quantity?: number) => boolean;
  setCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
};

const StoreContext = createContext<StoreValue | null>(null);

const emptySession: StoredSession = {
  selectedTenantId: null,
  locations: {},
  cartTenantId: null,
  cart: [],
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to load the catalog.';
}

function normalizeQuantity(quantity: number) {
  if (!Number.isFinite(quantity)) return 1;
  return Math.max(1, Math.min(99, Math.floor(quantity)));
}

export function StoreProvider({ children }: PropsWithChildren) {
  const [currentCatalog, setCurrentCatalog] = useState<Catalog | null>(null);
  const [session, setSession] = useState<StoredSession>(emptySession);
  const [hydrated, setHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deviceToken, setDeviceTokenState] = useState('');
  const [acceptedTosVersion, setAcceptedTosVersion] = useState<string | null>(null);

  const loadRemoteCatalog = useCallback(async () => {
    try {
      const nextCatalog = await fetchCatalog();
      setCurrentCatalog(nextCatalog);
      setIsOffline(false);
      setError(null);
      await AsyncStorage.setItem(CATALOG_KEY, JSON.stringify(nextCatalog));
    } catch (loadError) {
      setIsOffline(true);
      setError(errorMessage(loadError));
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const storedValues = await AsyncStorage.multiGet([
          CATALOG_KEY,
          SESSION_KEY,
          TOS_KEY,
        ]);
        const catalogJson = storedValues[0]?.[1] ?? null;
        const sessionJson = storedValues[1]?.[1] ?? null;
        const tosVersion = storedValues[2]?.[1] ?? null;
        if (!active) return;
        if (tosVersion) setAcceptedTosVersion(tosVersion);
        if (catalogJson) setCurrentCatalog(JSON.parse(catalogJson) as Catalog);
        if (sessionJson) {
          const stored = JSON.parse(sessionJson) as Partial<StoredSession>;
          setSession({
            selectedTenantId: stored.selectedTenantId ?? null,
            locations: stored.locations ?? {},
            cartTenantId: stored.cartTenantId ?? null,
            cart: Array.isArray(stored.cart) ? stored.cart : [],
          });
        }
      } catch {
        // A corrupt cache should never prevent the operator from reaching the POS.
      } finally {
        // Load the per-device POS token before any Terminal call needs it.
        await loadDeviceToken();
        if (active) setDeviceTokenState(getDeviceTokenSync() ?? '');
        if (active) {
          setHydrated(true);
          await loadRemoteCatalog();
          if (active) setIsLoading(false);
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [loadRemoteCatalog]);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }, [hydrated, session]);

  const selectedTenant = useMemo(
    () =>
      currentCatalog?.tenants.find((tenant) => tenant.id === session.selectedTenantId) ??
      null,
    [currentCatalog, session.selectedTenantId],
  );

  useEffect(() => {
    setTerminalTenant(selectedTenant?.id ?? null);
  }, [selectedTenant?.id]);

  const productMap = useMemo(() => {
    const products = selectedTenant?.products ?? [];
    return new Map(products.map((product) => [product.id, product]));
  }, [selectedTenant]);

  const cartItems = useMemo(
    () =>
      session.cart.flatMap((entry) => {
        const product = productMap.get(entry.productId);
        return product ? ([{ product, quantity: entry.quantity }] as CartItem[]) : [];
      }),
    [productMap, session.cart],
  );

  const totalCents = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + Math.round(item.product.price * 100) * item.quantity,
        0,
      ),
    [cartItems],
  );
  const itemCount = useMemo(
    () => cartItems.reduce((total, item) => total + item.quantity, 0),
    [cartItems],
  );

  const refreshCatalog = useCallback(async () => {
    setIsLoading(true);
    await loadRemoteCatalog();
    setIsLoading(false);
  }, [loadRemoteCatalog]);

  const saveDeviceToken = useCallback(async (token: string) => {
    await persistDeviceToken(token);
    setDeviceTokenState(token.trim());
  }, []);

  const acceptTos = useCallback(async () => {
    // Record locally first so acceptance holds even if offline; then best-effort
    // to the server for the platform's records.
    await AsyncStorage.setItem(TOS_KEY, TOS_VERSION);
    setAcceptedTosVersion(TOS_VERSION);
    try {
      await apiAcceptTos(TOS_VERSION, getTerminalTenant());
    } catch {
      // Server record can sync later; local acceptance already gates use.
    }
  }, []);

  const selectTenant = useCallback((tenantId: string, locationId?: string) => {
    setSession((previous) => ({
      ...previous,
      selectedTenantId: tenantId,
      locations: locationId
        ? { ...previous.locations, [tenantId]: locationId.trim() }
        : previous.locations,
      cartTenantId: previous.cartTenantId === tenantId ? tenantId : null,
      cart: previous.cartTenantId === tenantId ? previous.cart : [],
    }));
    setTerminalTenant(tenantId);
  }, []);

  const setLocationId = useCallback((locationId: string) => {
    setSession((previous) => {
      if (!previous.selectedTenantId) return previous;
      return {
        ...previous,
        locations: { ...previous.locations, [previous.selectedTenantId]: locationId.trim() },
      };
    });
  }, []);

  const addToCart = useCallback((product: Product, quantity = 1) => {
    const tenantId = session.selectedTenantId;
    const tenant = currentCatalog?.tenants.find((item) => item.id === tenantId);
    if (!tenant || product.soldOut || !tenant.products.some((item) => item.id === product.id)) {
      return false;
    }
    setSession((previous) => {
      if (previous.selectedTenantId !== tenantId) return previous;
      const safeQuantity = normalizeQuantity(quantity);
      const sameVendorCart = previous.cartTenantId === tenantId ? previous.cart : [];
      const existing = sameVendorCart.find((item) => item.productId === product.id);
      const cart = existing
        ? sameVendorCart.map((item) =>
            item.productId === product.id
              ? { ...item, quantity: Math.min(99, item.quantity + safeQuantity) }
              : item,
          )
        : [...sameVendorCart, { productId: product.id, quantity: safeQuantity }];
      return { ...previous, cartTenantId: tenantId, cart };
    });
    return true;
  }, [currentCatalog, session.selectedTenantId]);

  const setCartQuantity = useCallback((productId: string, quantity: number) => {
    setSession((previous) => ({
      ...previous,
      cart:
        quantity <= 0
          ? previous.cart.filter((item) => item.productId !== productId)
          : previous.cart.map((item) =>
              item.productId === productId
                ? { ...item, quantity: normalizeQuantity(quantity) }
                : item,
            ),
    }));
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setSession((previous) => ({
      ...previous,
      cart: previous.cart.filter((item) => item.productId !== productId),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setSession((previous) => ({ ...previous, cartTenantId: null, cart: [] }));
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      catalog: currentCatalog,
      selectedTenant,
      locationId: selectedTenant ? session.locations[selectedTenant.id] ?? '' : '',
      cartItems,
      totalCents,
      itemCount,
      isLoading,
      isOffline,
      error,
      deviceToken,
      saveDeviceToken,
      tosAccepted: acceptedTosVersion === TOS_VERSION,
      acceptTos,
      refreshCatalog,
      selectTenant,
      setLocationId,
      addToCart,
      setCartQuantity,
      removeFromCart,
      clearCart,
    }),
    [
      cartItems,
      currentCatalog,
      error,
      isLoading,
      isOffline,
      itemCount,
      deviceToken,
      saveDeviceToken,
      acceptedTosVersion,
      acceptTos,
      refreshCatalog,
      selectedTenant,
      session.locations,
      setLocationId,
      totalCents,
      selectTenant,
      addToCart,
      setCartQuantity,
      removeFromCart,
      clearCart,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider.');
  return value;
}
