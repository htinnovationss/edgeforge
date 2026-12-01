export interface PlatformConfig {
  name: string;
  applicationFeePercent: number;
  currency: string;
  baseDomain: string;
  collectShipping?: boolean;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  unit: string;
  image: string;
  description: string;
  soldOut: boolean;
  etsyListingId?: string | null;
}

export interface Tenant {
  id: string;
  name: string;
  tagline: string;
  accent: string;
  products: Product[];
}

export interface Catalog {
  platform: PlatformConfig;
  tenants: Tenant[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface TerminalIntentItem {
  productId: string;
  quantity: number;
}

export interface TerminalIntentResponse {
  id: string;
  clientSecret: string;
  amount: number;
}

export type RootStackParamList = {
  Vendor: undefined;
  Catalog: undefined;
  Scanner: undefined;
  Checkout: undefined;
};

