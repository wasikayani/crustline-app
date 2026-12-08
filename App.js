// App.js – entry point. Keep it small: providers + navigator only.
// ThemeProvider and AuthProvider wrap the whole app, so every screen
// can use useTheme() and useAuth().
// Q10: Reservation and Orders providers are app-wide (shared by customers
// and the manager).
// A2 Q6: the menu now comes from the server (useApi in the screens), so the
// MenuProvider was removed. AuthProvider restores a saved login on start.
// A2 Q7: orders and reservations are loaded from the server after login, so the
// splash screen only waits for the saved login (no more AsyncStorage data).
import { useState, useCallback } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/context/ThemeContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { RegionProvider, useRegion } from './src/context/RegionContext';
import { ReservationProvider } from './src/context/ReservationContext';
import { OrdersProvider } from './src/context/OrdersContext';
import AppNavigator from './src/navigation/AppNavigator';
import BrandSplash from './src/components/BrandSplash';
import './src/api/server'; // starts looking for the server on this Wi-Fi right away

// Inside the providers, so it can check that the saved login has been read
function AppContent() {
  const { isHydrated: authReady } = useAuth();
  const { isHydrated: regionReady } = useRegion();
  const isReady = authReady && regionReady;

  // Animated Crustline launch screen = loading screen while the saved login loads
  const [showSplash, setShowSplash] = useState(true);
  const hideSplash = useCallback(() => setShowSplash(false), []);

  return (
    <View style={{ flex: 1 }}>
      <AppNavigator />
      {showSplash && <BrandSplash isReady={isReady} onFinish={hideSplash} />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RegionProvider>
          <AuthProvider>
            <ReservationProvider>
              <OrdersProvider>
                <AppContent />
              </OrdersProvider>
            </ReservationProvider>
          </AuthProvider>
        </RegionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
