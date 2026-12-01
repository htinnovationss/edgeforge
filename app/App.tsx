import { StripeTerminalProvider } from "@stripe/stripe-terminal-react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { StoreProvider } from "./src/store";
import { CatalogScreen } from "./src/screens/CatalogScreen";
import { CheckoutScreen } from "./src/screens/CheckoutScreen";
import { ScannerScreen } from "./src/screens/ScannerScreen";
import { VendorScreen } from "./src/screens/VendorScreen";
import { tokenProvider } from "./src/terminalSession";
import type { RootStackParamList } from "./src/types";

const Stack = createNativeStackNavigator<RootStackParamList>();

function NavigationRoot() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Vendor"
        screenOptions={{
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: "700" },
        }}
      >
        <Stack.Screen
          name="Vendor"
          component={VendorScreen}
          options={{ title: "Choose vendor" }}
        />
        <Stack.Screen
          name="Catalog"
          component={CatalogScreen}
          options={{ title: "Sell" }}
        />
        <Stack.Screen
          name="Scanner"
          component={ScannerScreen}
          options={{ title: "Scan product" }}
        />
        <Stack.Screen
          name="Checkout"
          component={CheckoutScreen}
          options={{ title: "Tap to Pay", gestureEnabled: false }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StripeTerminalProvider logLevel="error" tokenProvider={tokenProvider}>
          <NavigationRoot />
        </StripeTerminalProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
