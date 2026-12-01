import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useStore } from '../store';
import type { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Scanner'>;
type ScanTarget = { tenantId: string | null; productId: string | null };

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

function parseScan(data: string): ScanTarget {
  try {
    const url = new URL(data);
    const queryTenant = url.searchParams.get('t');
    return {
      tenantId: queryTenant,
      productId: url.searchParams.get('id'),
    };
  } catch {
    const query = data.includes('?') ? data.slice(data.indexOf('?') + 1) : data;
    const values = new Map(
      query.split('&').map((part) => {
        const [key, value = ''] = part.split('=');
        return [safeDecode(key ?? ''), safeDecode(value)];
      }),
    );
    return { tenantId: values.get('t') || null, productId: values.get('id') || null };
  }
}

export function ScannerScreen({ navigation }: Props) {
  const { selectedTenant, addToCart } = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const handling = useRef(false);

  function reject(title: string, message: string) {
    setScanned(true);
    Alert.alert(title, message, [{ text: 'Scan again', onPress: () => {
      handling.current = false;
      setScanned(false);
    } }]);
  }

  function handleScan(result: BarcodeScanningResult) {
    if (handling.current || !selectedTenant) return;
    handling.current = true;
    const target = parseScan(result.data);
    const tenantId = target.tenantId || selectedTenant.id;

    if (!target.productId) {
      reject('Not a product QR', 'This code does not contain a product ID.');
      return;
    }
    if (tenantId !== selectedTenant.id) {
      reject(
        'Different vendor',
        `This product belongs to “${tenantId}”. Finish or clear the current vendor sale before switching.`,
      );
      return;
    }

    const product = selectedTenant.products.find((item) => item.id === target.productId);
    if (!product) {
      reject('Product not found', 'That product is not in the saved catalog for this vendor.');
      return;
    }
    if (product.soldOut) {
      reject('Sold out', `${product.name} is marked sold out and was not added.`);
      return;
    }

    addToCart(product);
    setScanned(true);
    navigation.navigate('Catalog');
  }

  if (!selectedTenant) {
    return (
      <View style={styles.permissionScreen}>
        <Text style={styles.permissionTitle}>Choose a vendor first</Text>
        <Pressable onPress={() => navigation.navigate('Vendor')} style={styles.permissionButton}>
          <Text style={styles.permissionButtonText}>Choose vendor</Text>
        </Pressable>
      </View>
    );
  }

  if (!permission) return <View style={styles.blackScreen} />;
  if (!permission.granted) {
    return (
      <View style={styles.permissionScreen}>
        <Text style={styles.permissionTitle}>Camera access is needed</Text>
        <Text style={styles.permissionBody}>
          Point the camera at a product QR from the printed vendor sheet. No photos are saved.
        </Text>
        <Pressable
          onPress={() => void requestPermission()}
          accessibilityRole="button"
          style={styles.permissionButton}
        >
          <Text style={styles.permissionButtonText}>Allow camera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : handleScan}
      />
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.topShade}>
          <Text style={styles.title}>Scan a product</Text>
          <Text style={styles.subtitle}>{selectedTenant.name}</Text>
        </View>
        <View style={styles.middleRow}>
          <View style={styles.sideShade} />
          <View style={styles.reticle} accessibilityLabel="Place QR code inside the frame" />
          <View style={styles.sideShade} />
        </View>
        <View style={styles.bottomShade}>
          <Text style={styles.tip}>Hold steady — the item adds automatically.</Text>
        </View>
      </View>
      <Pressable
        onPress={() => navigation.navigate('Catalog')}
        accessibilityRole="button"
        accessibilityLabel="Close scanner"
        style={styles.close}
      >
        <Text style={styles.closeText}>×</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  blackScreen: { flex: 1, backgroundColor: '#000' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  topShade: { flex: 1, backgroundColor: 'rgba(0,0,0,.62)', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 26 },
  middleRow: { flexDirection: 'row', height: 260 },
  sideShade: { flex: 1, backgroundColor: 'rgba(0,0,0,.62)' },
  reticle: { width: 260, borderWidth: 3, borderColor: '#7fffcf', borderRadius: 25, backgroundColor: 'transparent' },
  bottomShade: { flex: 1.25, backgroundColor: 'rgba(0,0,0,.62)', alignItems: 'center', paddingTop: 28 },
  title: { color: '#fff', fontSize: 27, fontWeight: '900' },
  subtitle: { color: '#d8e1dd', marginTop: 6, fontSize: 15 },
  tip: { color: '#fff', fontSize: 15, fontWeight: '600', textAlign: 'center', paddingHorizontal: 30 },
  close: { position: 'absolute', top: 20, right: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(0,0,0,.62)', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#fff', fontSize: 34, lineHeight: 38, fontWeight: '400' },
  permissionScreen: { flex: 1, backgroundColor: '#f5f3ed', alignItems: 'center', justifyContent: 'center', padding: 30 },
  permissionTitle: { color: '#17211e', fontSize: 25, fontWeight: '900', textAlign: 'center' },
  permissionBody: { color: '#646b67', fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 10, maxWidth: 380 },
  permissionButton: { backgroundColor: '#16735b', borderRadius: 13, minHeight: 50, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  permissionButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
