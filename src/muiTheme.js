// Shared MUI theme for the Teacher & Parent dashboards.
// Aligns Material-UI's defaults (which otherwise leak blue focus rings, blue
// tab indicators and default button sizing) with the app's design tokens in
// theme.css. MUI needs real colour values (it computes hover and alpha shades
// from them), so the token values are mirrored here, once for light and once
// for dark. ArabicLearningPlatform picks the one matching <html class="dark-mode">.

import { createTheme } from '@mui/material/styles';

const PALETTES = {
  light: {
    accent: '#4f46e5', accentDark: '#4338ca', accentLight: '#6366f1',
    bg: '#f3f4f9', surface: '#ffffff', border: '#e1e4ee',
    text: '#161a2b', text2: '#4a5068',
    success: '#15803d', warning: '#b45309', danger: '#c2410c', info: '#2563eb',
    tooltip: '#161a2b',
  },
  dark: {
    accent: '#5b5bd6', accentDark: '#4a4ac4', accentLight: '#a9b0fb',
    bg: '#10131c', surface: '#171a24', border: '#2a2f3e',
    text: '#eceef5', text2: '#aeb3c3',
    success: '#4cc38a', warning: '#f0b45b', danger: '#f08a6c', info: '#7aa7f7',
    tooltip: '#282b33',
  },
};

const build = (mode) => {
  const c = PALETTES[mode];
  return createTheme({
    palette: {
      mode,
      primary: { main: c.accent, dark: c.accentDark, light: c.accentLight, contrastText: '#ffffff' },
      secondary: { main: c.accent, contrastText: '#ffffff' },
      error: { main: c.danger },
      success: { main: c.success },
      warning: { main: c.warning },
      info: { main: c.info },
      background: { default: c.bg, paper: c.surface },
      text: { primary: c.text, secondary: c.text2 },
      divider: c.border,
    },

    shape: { borderRadius: 10 },

    typography: {
      fontFamily: "var(--font-sans, 'Readex Pro', 'Cairo', sans-serif)",
      button: { textTransform: 'none', fontWeight: 500 },
      h4: { fontWeight: 600 },
      h5: { fontWeight: 600 },
      h6: { fontWeight: 600 },
      subtitle1: { fontWeight: 500 },
    },

    components: {
      // Consistent, flat, evenly-sized buttons
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: 10,
            fontWeight: 500,
            minHeight: 44,
            paddingInline: 18,
            boxShadow: 'none',
          },
          sizeSmall: { minHeight: 36, paddingInline: 12 },
          sizeLarge: { minHeight: 48 },
          containedPrimary: { '&:hover': { backgroundColor: c.accentDark } },
        },
      },
      MuiIconButton: {
        styleOverrides: { root: { borderRadius: 10 } },
      },
      MuiCard: {
        styleOverrides: {
          root: { borderRadius: 16, border: `1px solid ${c.border}`, boxShadow: 'none', backgroundImage: 'none' },
        },
      },
      MuiPaper: {
        // MUI paints a white overlay gradient on dark-mode Paper; the app's
        // surfaces are flat, so it is switched off.
        styleOverrides: { root: { backgroundImage: 'none' }, rounded: { borderRadius: 16 } },
      },
      MuiDialog: {
        styleOverrides: { paper: { borderRadius: 20 } },
      },
      MuiOutlinedInput: {
        styleOverrides: { root: { borderRadius: 10 } },
      },
      MuiTextField: {
        defaultProps: { size: 'small' },
      },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 500, minHeight: 48, fontSize: '0.9375rem' },
        },
      },
      MuiTabs: {
        styleOverrides: { indicator: { height: 2, borderRadius: 2 } },
      },
      MuiChip: {
        styleOverrides: { root: { borderRadius: 8, fontWeight: 500 } },
      },
      MuiAppBar: {
        styleOverrides: { root: { boxShadow: 'none' } },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { borderRadius: 8, fontSize: '0.8125rem', backgroundColor: c.tooltip },
        },
      },
    },
  });
};

export const stellarMuiThemeLight = build('light');
export const stellarMuiThemeDark = build('dark');

export default stellarMuiThemeLight;
