// src/screens/CountryScreen.js
// A3: first screen on a new phone. The customer picks Pakistan, USA or UK;
// prices, currency, tax and the phone number format follow this choice.

import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useRegion } from '../context/RegionContext';
import { REGIONS, REGION_ORDER } from '../config/regions';
import { radius, spacing } from '../theme/colors';

export function CountryList({ selected, onSelect }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.list}>
      {REGION_ORDER.map((code) => {
        const r = REGIONS[code];
        const active = selected === code;
        return (
          <TouchableOpacity
            key={code}
            style={[styles.option, active && styles.optionActive]}
            onPress={() => onSelect(code)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${r.name}, prices in ${r.currency}`}
          >
            <Text style={styles.flag}>{r.flag}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{r.name}</Text>
              <Text style={styles.meta}>
                Prices in {r.currency} · {r.taxLabel}
              </Text>
            </View>
            <Ionicons
              name={active ? 'checkmark-circle' : 'chevron-forward'}
              size={22}
              color={active ? colors.primaryText : colors.textMuted}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function CountryScreen() {
  const { colors } = useTheme();
  const { code, chooseRegion } = useRegion();
  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name="globe-outline" size={30} color={colors.primaryText} />
        </View>
        <Text style={styles.title}>Where are you ordering from?</Text>
        <Text style={styles.subtitle}>
          We'll show prices in your currency. You can change this later in your profile.
        </Text>
      </View>
      <CountryList selected={code} onSelect={chooseRegion} />
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
    header: { alignItems: 'center', marginTop: 48, marginBottom: spacing.lg },
    icon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    title: { fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center' },
    subtitle: { fontSize: 15, color: colors.textMuted, textAlign: 'center', marginTop: 8, lineHeight: 21 },
    list: { gap: 12 },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      minHeight: 72,
      paddingHorizontal: 16,
      borderRadius: radius.lg,
      backgroundColor: colors.card,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    optionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    flag: { fontSize: 30 },
    name: { fontSize: 17, fontWeight: '800', color: colors.text },
    meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  });
