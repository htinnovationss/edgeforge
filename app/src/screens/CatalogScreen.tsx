import React, { useEffect } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { useStore } from '../store';
import type { Product, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Catalog'>;

function currency(amountCents: number, code = 'USD') {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).format(
      amountCents / 100,
    );
  } catch {
    return `$${(amountCents / 100).toFixed(2)}`;
  }
}

export function CatalogScreen({ navigation }: Props) {
  const {
    catalog,
    selectedTenant,
    locationId,
    cartItems,
    totalCents,
    itemCount,
    isOffline,
    addToCart,
    setCartQuantity,
    clearCart,
  } = useStore();
  const { width } = useWindowDimensions();
  const columns = width >= 720 ? 3 : 2;
  const accent = selectedTenant?.accent || '#16735b';
  const currencyCode = catalog?.platform.currency || 'USD';

  useEffect(() => {
    if (!selectedTenant || !locationId) navigation.navigate('Vendor');
  }, [locationId, navigation, selectedTenant]);

  if (!selectedTenant) return null;

  function buyInstantly(product: Product) {
    clearCart();
    addToCart(product);
    navigation.navigate('Checkout');
  }

  return (
    <View style={styles.screen}>
      <FlatList
        key={columns}
        data={selectedTenant.products}
        numColumns={columns}
        keyExtractor={(product) => product.id}
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>NOW SELLING</Text>
              <Text style={styles.title}>{selectedTenant.name}</Text>
              <Text style={styles.tagline}>{selectedTenant.tagline || 'Tap an item to build a sale.'}</Text>
            </View>
            <Pressable
              onPress={() => navigation.navigate('Scanner')}
              accessibilityRole="button"
              accessibilityLabel="Scan a product QR code"
              style={({ pressed }) => [styles.scanButton, pressed && styles.pressed]}
            >
              <Text style={styles.scanIcon}>⌗</Text>
              <Text style={styles.scanText}>Scan</Text>
            </Pressable>
            {isOffline ? (
              <View style={styles.offlineBanner} accessibilityRole="alert">
                <Text style={styles.offlineText}>Offline catalog · Terminal may batch eligible payments</Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.productCard}>
            {item.image ? (
              <Image source={{ uri: item.image }} style={styles.image} accessibilityIgnoresInvertColors />
            ) : (
              <View style={[styles.image, styles.imageFallback]}>
                <Text style={styles.imageFallbackText}>POS</Text>
              </View>
            )}
            <View style={styles.productBody}>
              <Text numberOfLines={2} style={styles.productName}>{item.name}</Text>
              <Text style={styles.unit}>{item.unit || 'each'}</Text>
              <Text style={styles.price}>{currency(Math.round(item.price * 100), currencyCode)}</Text>
              {item.soldOut ? (
                <View style={styles.soldOut}><Text style={styles.soldOutText}>Sold out</Text></View>
              ) : (
                <>
                  <Pressable
                    onPress={() => addToCart(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${item.name} to cart`}
                    style={({ pressed }) => [styles.addButton, { borderColor: accent }, pressed && styles.pressed]}
                  >
                    <Text style={[styles.addButtonText, { color: accent }]}>Add to cart</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => buyInstantly(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Buy ${item.name} instantly`}
                    style={({ pressed }) => [styles.buyButton, { backgroundColor: accent }, pressed && styles.pressed]}
                  >
                    <Text style={styles.buyButtonText}>Buy instantly</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No products are available for this vendor.</Text>}
        ListFooterComponent={
          cartItems.length ? (
            <View style={styles.cartPanel}>
              <View style={styles.cartHeading}>
                <Text style={styles.cartTitle}>Current sale</Text>
                <Pressable onPress={clearCart} accessibilityRole="button">
                  <Text style={styles.clearText}>Clear</Text>
                </Pressable>
              </View>
              {cartItems.map(({ product, quantity }) => (
                <View key={product.id} style={styles.cartLine}>
                  <View style={styles.cartLineCopy}>
                    <Text style={styles.cartProduct}>{product.name}</Text>
                    <Text style={styles.cartPrice}>{currency(Math.round(product.price * 100) * quantity, currencyCode)}</Text>
                  </View>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() => setCartQuantity(product.id, quantity - 1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove one ${product.name}`}
                      style={styles.stepButton}
                    ><Text style={styles.stepText}>−</Text></Pressable>
                    <Text style={styles.quantity} accessibilityLabel={`Quantity ${quantity}`}>{quantity}</Text>
                    <Pressable
                      onPress={() => setCartQuantity(product.id, quantity + 1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Add one ${product.name}`}
                      style={styles.stepButton}
                    ><Text style={styles.stepText}>+</Text></Pressable>
                  </View>
                </View>
              ))}
              <View style={styles.totalLine}>
                <Text style={styles.totalLabel}>{itemCount} {itemCount === 1 ? 'item' : 'items'}</Text>
                <Text style={styles.total}>{currency(totalCents, currencyCode)}</Text>
              </View>
              <Pressable
                onPress={() => navigation.navigate('Checkout')}
                accessibilityRole="button"
                accessibilityLabel={`Checkout ${currency(totalCents, currencyCode)}`}
                style={({ pressed }) => [styles.checkoutButton, { backgroundColor: accent }, pressed && styles.pressed]}
              >
                <Text style={styles.checkoutText}>Checkout · {currency(totalCents, currencyCode)}</Text>
              </Pressable>
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f3ed' },
  list: { padding: 14, paddingBottom: 48 },
  row: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', padding: 6, marginBottom: 12 },
  headerCopy: { flex: 1, minWidth: 220 },
  eyebrow: { color: '#16735b', fontSize: 11, letterSpacing: 1.8, fontWeight: '800' },
  title: { color: '#17211e', fontSize: 29, fontWeight: '800', marginTop: 4 },
  tagline: { color: '#68706c', fontSize: 15, marginTop: 3 },
  scanButton: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fff', paddingHorizontal: 15, minHeight: 46, borderRadius: 13, borderWidth: 1, borderColor: '#dfe1dc' },
  scanIcon: { color: '#17211e', fontSize: 23, fontWeight: '800' },
  scanText: { color: '#17211e', fontWeight: '800' },
  offlineBanner: { width: '100%', backgroundColor: '#fff1c9', padding: 10, borderRadius: 10, marginTop: 12 },
  offlineText: { color: '#6d5310', fontWeight: '600' },
  productCard: { flex: 1, minWidth: 0, backgroundColor: '#fff', borderRadius: 17, overflow: 'hidden', marginBottom: 12, borderWidth: 1, borderColor: '#e2e3de' },
  image: { width: '100%', aspectRatio: 1.15, backgroundColor: '#e5e6e0' },
  imageFallback: { alignItems: 'center', justifyContent: 'center' },
  imageFallbackText: { color: '#8b918d', fontWeight: '900', fontSize: 23, letterSpacing: 2 },
  productBody: { padding: 12 },
  productName: { color: '#17211e', fontWeight: '800', fontSize: 16, minHeight: 39 },
  unit: { color: '#7c827f', fontSize: 12, marginTop: 3 },
  price: { color: '#17211e', fontWeight: '900', fontSize: 18, marginTop: 7, marginBottom: 10 },
  addButton: { minHeight: 42, borderWidth: 1.5, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  addButtonText: { fontWeight: '800', fontSize: 13 },
  buyButton: { minHeight: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  buyButtonText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  soldOut: { minHeight: 92, backgroundColor: '#eee9e6', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  soldOutText: { color: '#8a4b42', fontWeight: '800' },
  empty: { color: '#68706c', textAlign: 'center', padding: 30 },
  cartPanel: { backgroundColor: '#fff', padding: 18, borderRadius: 18, marginTop: 14, borderWidth: 1, borderColor: '#e2e3de' },
  cartHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8 },
  cartTitle: { color: '#17211e', fontWeight: '900', fontSize: 21 },
  clearText: { color: '#a2382d', fontWeight: '700', padding: 8 },
  cartLine: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#dfe1dc', paddingVertical: 12 },
  cartLineCopy: { flex: 1, paddingRight: 10 },
  cartProduct: { color: '#252d29', fontWeight: '700' },
  cartPrice: { color: '#6d746f', marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#d6d9d4', borderRadius: 10, overflow: 'hidden' },
  stepButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f6f6f2' },
  stepText: { fontSize: 21, color: '#17211e', fontWeight: '700' },
  quantity: { minWidth: 30, textAlign: 'center', fontWeight: '800', color: '#17211e' },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8, marginBottom: 13 },
  totalLabel: { color: '#68706c', fontWeight: '600' },
  total: { color: '#17211e', fontSize: 25, fontWeight: '900' },
  checkoutButton: { minHeight: 54, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  checkoutText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  pressed: { opacity: 0.75 },
});
