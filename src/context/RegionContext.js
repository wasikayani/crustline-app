// src/context/RegionContext.js
// A3: the country the customer picked (Pakistan, USA or UK) before signing in.
// Saved on the phone, sent to the server with every request (X-Region header),
// and used by every screen to show money in the right currency.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setRegionCode } from '../api/client';
import { REGIONS, getRegion, formatMoney, formatShortMoney, setCurrentRegion } from '../config/regions';

const REGION_KEY = 'crustline.region';
const RegionContext = createContext(null);

export function RegionProvider({ children }) {
  const [code, setCode] = useState(null); // null = not chosen yet -> country screen
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(REGION_KEY)
      .then((saved) => {
        if (saved && REGIONS[saved]) {
          setRegionCode(saved);
          setCurrentRegion(saved);
          setCode(saved);
        }
      })
      .finally(() => setIsHydrated(true));
  }, []);

  const chooseRegion = useCallback(async (next) => {
    setRegionCode(next); // requests use the new country right away
    setCurrentRegion(next);
    setCode(next);
    if (next) await AsyncStorage.setItem(REGION_KEY, next);
    else await AsyncStorage.removeItem(REGION_KEY);
  }, []);

  const value = useMemo(() => {
    const region = code ? getRegion(code) : null;
    return {
      code,
      region,
      isHydrated,
      chooseRegion,
      format: (amount) => formatMoney(amount, region || getRegion()),
      formatShort: (amount) => formatShortMoney(amount, region || getRegion()),
    };
  }, [code, isHydrated, chooseRegion]);

  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
}

export function useRegion() {
  const context = useContext(RegionContext);
  if (context === null) throw new Error('useRegion() must be used inside <RegionProvider>.');
  return context;
}
