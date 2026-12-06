// src/theme/colors.js
// ONE place for ALL colours in the app (Pizza Red + Cream brand, A3).
// Every screen reads these through useTheme(), so the dark-mode switch
// changes the whole app instantly (Q6).

export const lightColors = {
  primary: '#B91C1C', // pizza red – buttons, active chips, badges
  primaryDark: '#7F1D1D', // pressed / avatar
  primarySoft: '#FEE2E2', // light red backgrounds (selected role, badges)
  primaryText: '#B91C1C', // red used for TEXT and icons on the page (prices, links)
  onPrimary: '#FFFFFF', // text/icons placed on top of primary
  header: '#B91C1C', // top bar background
  accent: '#D97706', // amber – "Daily Special" badge, ratings
  background: '#FBF7EF', // cream page background
  card: '#FFFFFF', // cards, inputs, sheets
  muted: '#EFE9DC', // image placeholders, segmented control, skeleton
  text: '#2A1A14', // main text
  textMuted: '#6B7280', // hints, secondary text
  border: '#E7E1D3', // input and card borders
  divider: '#F0EBE0',
  error: '#DC2626',
  errorSoft: '#FEE2E2',
  success: '#16A34A',
  white: '#FFFFFF',
  toast: '#2A1A14', // toast background
  toastText: '#FFFFFF',
  overlay: 'rgba(40, 10, 6, 0.55)', // film over hero images
  backdrop: 'rgba(30, 8, 6, 0.45)', // dim behind modals / sheets
  shadow: '#2A1A14',
};

export const darkColors = {
  primary: '#DC2626',
  primaryDark: '#7F1D1D',
  primarySoft: '#3B1414',
  primaryText: '#F87171',
  onPrimary: '#FFFFFF',
  header: '#2A0E0E',
  accent: '#F59E0B',
  background: '#140B0A',
  card: '#221412',
  muted: '#2E1C19',
  text: '#F3EFE6',
  textMuted: '#9CA3AF',
  border: '#3A2622',
  divider: '#2F1E1B',
  error: '#F87171',
  errorSoft: '#3B1F1F',
  success: '#4ADE80',
  white: '#FFFFFF',
  toast: '#F3EFE6',
  toastText: '#140B0A',
  overlay: 'rgba(0, 0, 0, 0.6)',
  backdrop: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
};

// Shared sizes so every screen looks consistent
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 8, md: 12, lg: 20, pill: 999 };
