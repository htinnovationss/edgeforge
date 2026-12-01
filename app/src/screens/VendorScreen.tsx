import React, { useEffect, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { TOS_URL, TOS_VERSION } from '../config';
import { useStore } from '../store';
import type { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Vendor'>;

export function VendorScreen({ navigation }: Props) {
  const {
    catalog,
    selectedTenant,
    locationId,
    isLoading,
    isOffline,
    error,
    deviceToken,
    saveDeviceToken,
    tosAccepted,
    acceptTos,
    refreshCatalog,
    selectTenant,
  } = useStore();
  const [draftLocations, setDraftLocations] = useState<Record<string, string>>({});
  const [validation, setValidation] = useState<string | null>(null);
  const [validationTenantId, setValidationTenantId] = useState<string | null>(null);
  const [tokenDraft, setTokenDraft] = useState('');
  const [tokenSaved, setTokenSaved] = useState(false);

  async function saveToken() {
    await saveDeviceToken(tokenDraft);
    setTokenDraft('');
    setTokenSaved(true);
  }

  useEffect(() => {
    if (selectedTenant && locationId) {
      setDraftLocations((current) => ({ ...current, [selectedTenant.id]: locationId }));
    }
  }, [locationId, selectedTenant]);

  function continueWith(tenantId: string) {
    if (!deviceToken) {
      setValidationTenantId(tenantId);
      setValidation('Enter this device’s POS token above before taking payments.');
      return;
    }
    if (!tosAccepted) {
      setValidationTenantId(tenantId);
      setValidation('Review and accept the Terms of Service above before taking payments.');
      return;
    }
    const value = (draftLocations[tenantId] ?? '').trim();
    if (!/^tml_[A-Za-z0-9_]+$/.test(value)) {
      setValidationTenantId(tenantId);
      setValidation('Enter the Stripe Terminal Location ID for this vendor (starts with tml_).');
      return;
    }
    selectTenant(tenantId, value);
    setValidation(null);
    setValidationTenantId(null);
    navigation.navigate('Catalog');
  }

  if (isLoading && !catalog) {
    return (
      <View style={styles.center} accessibilityLabel="Loading vendors">
        <ActivityIndicator size="large" color="#16735b" />
        <Text style={styles.loadingText}>Loading vendors…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>REMOTE POS</Text>
        <Text style={styles.title}>Choose your booth</Text>
        <Text style={styles.subtitle}>
          Each vendor uses its own Stripe account and Terminal location.
        </Text>

        <View style={styles.card}>
          <Text style={styles.vendorName}>Device</Text>
          {deviceToken ? (
            <Text style={styles.deviceOk}>✓ This device is authorized for payments.</Text>
          ) : (
            <Text style={styles.tagline}>
              Enter the POS token issued for this device (Admin → provision device).
            </Text>
          )}
          <Text style={[styles.label, { marginTop: 12 }]}>
            {deviceToken ? 'Replace device token' : 'Device POS token'}
          </Text>
          <TextInput
            value={tokenDraft}
            onChangeText={(value) => {
              setTokenDraft(value);
              setTokenSaved(false);
            }}
            placeholder="pos_…"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={() => void saveToken()}
            accessibilityLabel="Device POS token"
            style={styles.input}
          />
          {tokenSaved ? (
            <Text style={styles.deviceOk}>Saved to this device.</Text>
          ) : null}
          <Pressable
            onPress={() => void saveToken()}
            disabled={!tokenDraft.trim()}
            accessibilityRole="button"
            accessibilityLabel="Save device token"
            style={({ pressed }) => [
              styles.primaryButton,
              { backgroundColor: tokenDraft.trim() ? '#16735b' : '#b8bdb7' },
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>Save device token</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.vendorName}>Terms of Service</Text>
          {tosAccepted ? (
            <Text style={styles.deviceOk}>✓ Accepted (version {TOS_VERSION}).</Text>
          ) : (
            <>
              <Text style={styles.tagline}>
                You must review and accept the Terms of Service before taking payments.
              </Text>
              <Pressable
                onPress={() => void Linking.openURL(TOS_URL)}
                accessibilityRole="link"
                accessibilityLabel="View the Terms of Service"
              >
                <Text style={styles.tosLink}>View the Terms of Service ↗</Text>
              </Pressable>
              <Pressable
                onPress={() => void acceptTos()}
                accessibilityRole="button"
                accessibilityLabel="Accept the Terms of Service"
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: '#16735b', marginTop: 12 },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>I agree to the Terms</Text>
              </Pressable>
            </>
          )}
        </View>

        {isOffline ? (
          <View style={styles.offlineBanner} accessibilityRole="alert">
            <Text style={styles.offlineText}>Offline — showing the last saved catalog.</Text>
          </View>
        ) : null}

        {catalog?.tenants.map((tenant) => {
          const selected = selectedTenant?.id === tenant.id;
          const draft = draftLocations[tenant.id] ?? (selected ? locationId : '');
          return (
            <View
              key={tenant.id}
              style={[styles.card, selected && { borderColor: tenant.accent || '#16735b' }]}
            >
              <View style={styles.vendorHeading}>
                <View style={[styles.dot, { backgroundColor: tenant.accent || '#16735b' }]} />
                <View style={styles.vendorCopy}>
                  <Text style={styles.vendorName}>{tenant.name}</Text>
                  {tenant.tagline ? <Text style={styles.tagline}>{tenant.tagline}</Text> : null}
                </View>
              </View>

              <Text style={styles.label}>Terminal Location ID</Text>
              <TextInput
                value={draft}
                onChangeText={(value) => {
                  setDraftLocations((current) => ({ ...current, [tenant.id]: value }));
                  if (validationTenantId === tenant.id) setValidation(null);
                }}
                placeholder="tml_…"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={() => continueWith(tenant.id)}
                accessibilityLabel={`Terminal Location ID for ${tenant.name}`}
                style={styles.input}
              />
              {validationTenantId === tenant.id && validation ? (
                <Text style={styles.validation} accessibilityRole="alert">
                  {validation}
                </Text>
              ) : null}
              <Pressable
                onPress={() => continueWith(tenant.id)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${tenant.name} catalog`}
                style={({ pressed }) => [
                  styles.primaryButton,
                  { backgroundColor: tenant.accent || '#16735b' },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>Use this vendor</Text>
              </Pressable>
            </View>
          );
        })}

        {!catalog?.tenants.length ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No vendors found</Text>
            <Text style={styles.emptyBody}>{error ?? 'The catalog is empty.'}</Text>
            <Pressable onPress={() => void refreshCatalog()} style={styles.retryButton}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f3ed' },
  content: { padding: 22, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f3ed' },
  loadingText: { marginTop: 12, color: '#5d645f', fontSize: 16 },
  eyebrow: { color: '#16735b', fontWeight: '800', fontSize: 12, letterSpacing: 2 },
  title: { color: '#13231e', fontSize: 34, fontWeight: '800', marginTop: 8 },
  subtitle: { color: '#5d645f', fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 20 },
  offlineBanner: { backgroundColor: '#fff1c9', borderRadius: 12, padding: 12, marginBottom: 14 },
  offlineText: { color: '#6d5310', fontWeight: '600' },
  card: { backgroundColor: '#fff', borderWidth: 2, borderColor: '#e3e4de', borderRadius: 20, padding: 18, marginBottom: 16 },
  vendorHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  dot: { width: 13, height: 13, borderRadius: 7, marginRight: 11 },
  vendorCopy: { flex: 1 },
  vendorName: { color: '#17211e', fontWeight: '800', fontSize: 20 },
  tagline: { color: '#717773', marginTop: 3 },
  deviceOk: { color: '#16735b', fontWeight: '700', marginTop: 6 },
  tosLink: { color: '#16735b', fontWeight: '700', marginTop: 10 },
  label: { color: '#3f4743', fontSize: 13, fontWeight: '700', marginBottom: 7 },
  input: { borderWidth: 1, borderColor: '#cdd1cb', backgroundColor: '#fafaf7', borderRadius: 12, paddingHorizontal: 13, height: 48, fontSize: 16, color: '#17211e' },
  validation: { color: '#a2382d', marginTop: 7, lineHeight: 19 },
  primaryButton: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 13 },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.78 },
  empty: { alignItems: 'center', backgroundColor: '#fff', padding: 24, borderRadius: 18 },
  emptyTitle: { fontSize: 19, fontWeight: '800', color: '#17211e' },
  emptyBody: { marginTop: 7, color: '#686f6b', textAlign: 'center' },
  retryButton: { marginTop: 16, borderWidth: 1, borderColor: '#16735b', paddingVertical: 11, paddingHorizontal: 18, borderRadius: 11 },
  retryText: { color: '#16735b', fontWeight: '800' },
});
