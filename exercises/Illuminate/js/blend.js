window.Illuminate = window.Illuminate || {};

(function () {
  // Semantic anchor palettes (used as interpolation ingredients, NOT rigid presets)
  const ANCHORS = {
    renaissance: {
      desk1: '#231914',
      desk2: '#17100c',
      deskGlow: '#c5942d',
      parchment1: '#fbf5e7',
      parchment2: '#f3e8cf',
      parchment3: '#e8d7b6',
      inkPrimary: '#2e2017',
      inkSecondary: '#5a4232',
      primary: '#b55464',       // dusty rose
      primaryLight: '#d98895',
      secondary: '#2d6f6e',     // verdigris teal
      secondaryLight: '#589c9a',
      leaf: '#567a54',          // sage leaf
      leafLight: '#7ea374',
      gold: '#c6942e',
      goldLight: '#f2d98a',
      goldDark: '#8a5f14',
      dropBg1: '#235857',
      dropBg2: '#163838'
    },
    gothic: {
      desk1: '#1d1612',
      desk2: '#120d0a',
      deskGlow: '#9e2a2b',
      parchment1: '#f0dfbc',
      parchment2: '#e4cca0',
      parchment3: '#d3b582',
      inkPrimary: '#22160d',
      inkSecondary: '#4a3322',
      primary: '#9e2a2b',       // vermilion crimson
      primaryLight: '#cb5654',
      secondary: '#1f3c88',     // ultramarine lapis
      secondaryLight: '#496ab8',
      leaf: '#3f5d3a',          // holly green
      leafLight: '#66875f',
      gold: '#c99726',
      goldLight: '#f5df96',
      goldDark: '#7d570f',
      dropBg1: '#1f3c88',
      dropBg2: '#112252'
    },
    celtic: {
      desk1: '#111f18',
      desk2: '#0a140f',
      deskGlow: '#c6972c',
      parchment1: '#f2ecda',
      parchment2: '#e6dcc1',
      parchment3: '#d6c8a4',
      inkPrimary: '#1c2119',
      inkSecondary: '#424a3c',
      primary: '#1e5631',       // forest emerald
      primaryLight: '#418258',
      secondary: '#9b4d2b',     // russet ochre
      secondaryLight: '#c77a52',
      leaf: '#2f6e44',
      leafLight: '#5a9c6d',
      gold: '#c6972c',
      goldLight: '#f0d788',
      goldDark: '#7c5b14',
      dropBg1: '#1e5631',
      dropBg2: '#0f2f1a'
    },
    deco: {
      desk1: '#0f1b1d',
      desk2: '#080e10',
      deskGlow: '#d4a644',
      parchment1: '#f7f1e3',
      parchment2: '#ece2cb',
      parchment3: '#dfd1b3',
      inkPrimary: '#161b1c',
      inkSecondary: '#414f52',
      primary: '#135e63',       // peacock jade-teal
      primaryLight: '#2f8c92',
      secondary: '#1c2b36',     // smoked midnight obsidian
      secondaryLight: '#3f5666',
      leaf: '#2d6a66',
      leafLight: '#5a9894',
      gold: '#c99c38',          // burnished brass
      goldLight: '#f5dc8c',
      goldDark: '#876419',
      dropBg1: '#135e63',
      dropBg2: '#0a2f33'
    },
    minimal: {
      desk1: '#232528',
      desk2: '#17181b',
      deskGlow: '#b5a27e',
      parchment1: '#fafaf7',
      parchment2: '#f2f1ec',
      parchment3: '#e7e5de',
      inkPrimary: '#1f2124',
      inkSecondary: '#595f68',
      primary: '#3f4854',       // refined architectural slate
      primaryLight: '#6c7785',
      secondary: '#7a7f86',     // cool graphite
      secondaryLight: '#a6abb2',
      leaf: '#5f6b66',          // muted eucalyptus
      leafLight: '#899691',
      gold: '#9f8b67',          // whisper champagne-brass
      goldLight: '#d4c5a8',
      goldDark: '#6f5f42',
      dropBg1: '#2a3038',
      dropBg2: '#181c20'
    }
  };

  const STYLE_KEYS = ['renaissance', 'gothic', 'celtic', 'deco', 'minimal'];

  function clamp01(v) {
    const n = Number(v);
    if (Number.isNaN(n)) return 0;
    return Math.max(0, Math.min(1, n));
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function rgbToHex(r, g, b) {
    const toHex = (c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function mixHex2(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const k = clamp01(t);
    return rgbToHex(
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k,
      a[2] + (b[2] - a[2]) * k
    );
  }

  function mixHexN(weights, key) {
    let r = 0, g = 0, b = 0;
    for (const k of STYLE_KEYS) {
      const w = weights[k] || 0;
      const [cr, cg, cb] = hexToRgb(ANCHORS[k][key]);
      r += cr * w;
      g += cg * w;
      b += cb * w;
    }
    return rgbToHex(r, g, b);
  }

  function hexToRgba(hex, alpha) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }

  function normalizeWeights(w) {
    const raw = {};
    let sum = 0;
    for (const k of STYLE_KEYS) {
      const val = Math.max(0, Number(w && w[k]) || 0);
      raw[k] = val;
      sum += val;
    }
    if (sum <= 0) {
      return { renaissance: 0.3, gothic: 0.2, celtic: 0.2, deco: 0.15, minimal: 0.15 };
    }
    const out = {};
    for (const k of STYLE_KEYS) {
      out[k] = raw[k] / sum;
    }
    return out;
  }

  function getTypographyStack(voice) {
    if (voice === 'blackletter') {
      return {
        body: '"IM Fell English", "Cormorant Garamond", Palatino, Georgia, serif',
        display: '"UnifrakturMaguntia", "Cinzel Decorative", Georgia, serif',
        dropcap: '"UnifrakturMaguntia", "Cinzel Decorative", Georgia, serif',
        displayTracking: '0.03em'
      };
    }
    if (voice === 'deco') {
      return {
        body: '"Cormorant Garamond", Palatino, Georgia, serif',
        display: '"Poiret One", "Cinzel Decorative", sans-serif',
        dropcap: '"Poiret One", "Cinzel Decorative", sans-serif',
        displayTracking: '0.16em'
      };
    }
    if (voice === 'minimal') {
      return {
        body: '"Inter", system-ui, -apple-system, sans-serif',
        display: '"Inter", system-ui, -apple-system, sans-serif',
        dropcap: '"Cormorant Garamond", Palatino, Georgia, serif',
        displayTracking: '0.14em'
      };
    }
    if (voice === 'insular') {
      return {
        body: '"Cormorant Garamond", Palatino, Georgia, serif',
        display: '"Cinzel Decorative", Georgia, serif',
        dropcap: '"Cinzel Decorative", Georgia, serif',
        displayTracking: '0.09em'
      };
    }
    return {
      body: '"Cormorant Garamond", "IM Fell English", Palatino, Georgia, serif',
      display: '"Cinzel Decorative", "Cormorant Garamond", Palatino, Georgia, serif',
      dropcap: '"Cinzel Decorative", "Cormorant Garamond", Palatino, Georgia, serif',
      displayTracking: '0.05em'
    };
  }

  function getColophonText(blend) {
    const w = normalizeWeights(blend.weights);
    let top = 'renaissance';
    for (const k of STYLE_KEYS) {
      if (w[k] > w[top]) top = k;
    }
    if (top === 'deco') return 'Finis · Anno Lucis';
    if (top === 'minimal') return 'Finis · Folio';
    if (top === 'gothic') return blend.agePatina > 0.55 ? 'Explicit · Deo Gratias' : 'Explicit · Finis Libri';
    if (top === 'celtic') return 'Finis · Scriptum Est';
    return 'Finis · Florilegium';
  }

  // Produce interpolated CSS custom properties & SVG colors from a 5-way blend config
  function computeBlendedTokens(blend) {
    const w = normalizeWeights(blend.weights);
    const age = clamp01(blend.agePatina);
    const density = clamp01(blend.ornamentDensity);

    const mix = (key) => mixHexN(w, key);

    // Parchment aging blends between fresh ivory and deep antique vellum
    const baseP1 = mix('parchment1');
    const baseP2 = mix('parchment2');
    const baseP3 = mix('parchment3');
    const parchment1 = mixHex2('#fdf9f0', mixHex2(baseP1, '#e6cfa3', age * 0.55), 0.35 + age * 0.65);
    const parchment2 = mixHex2('#f6eedc', mixHex2(baseP2, '#d5b57e', age * 0.6), 0.35 + age * 0.65);
    const parchment3 = mixHex2('#ece0c6', mixHex2(baseP3, '#bc9862', age * 0.68), 0.35 + age * 0.65);

    const colors = {
      primary: mix('primary'),
      primaryLight: mix('primaryLight'),
      secondary: mix('secondary'),
      secondaryLight: mix('secondaryLight'),
      leaf: mix('leaf'),
      leafLight: mix('leafLight'),
      gold: mix('gold'),
      goldLight: mix('goldLight'),
      goldDark: mix('goldDark'),
      ink: mix('inkPrimary'),
      parchment: parchment2,
      dropBg1: mix('dropBg1'),
      dropBg2: mix('dropBg2')
    };

    const typo = getTypographyStack(blend.typography);

    const cssVars = {
      '--bg-desk-1': mix('desk1'),
      '--bg-desk-2': mix('desk2'),
      '--desk-glow': hexToRgba(mix('deskGlow'), 0.13 + density * 0.08),
      '--parchment-1': parchment1,
      '--parchment-2': parchment2,
      '--parchment-3': parchment3,
      '--parchment-edge': hexToRgba(mix('goldDark'), 0.18 + age * 0.24),
      '--parchment-grain-a': hexToRgba(mix('inkSecondary'), 0.02 + age * 0.032),
      '--parchment-grain-b': hexToRgba(mix('goldDark'), 0.015 + age * 0.025),
      '--ink-primary': mix('inkPrimary'),
      '--ink-secondary': mix('inkSecondary'),
      '--ink-rubric': colors.primary,
      '--accent-primary': colors.primary,
      '--accent-secondary': colors.secondary,
      '--accent-leaf': colors.leaf,
      '--accent-gold': colors.gold,
      '--accent-gold-light': colors.goldLight,
      '--accent-gold-dark': colors.goldDark,
      '--rule-outer': hexToRgba(colors.primary, 0.45 + density * 0.32),
      '--rule-inner': hexToRgba(colors.secondary, 0.32 + density * 0.28),
      '--font-body': typo.body,
      '--font-display': typo.display,
      '--font-dropcap': typo.dropcap,
      '--display-tracking': typo.displayTracking,
      '--screen-orn-opacity': (0.36 + density * 0.42).toFixed(2),
      '--screen-vine-opacity': (0.26 + density * 0.32).toFixed(2)
    };

    return {
      weights: w,
      colors,
      cssVars,
      agePatina: age,
      ornamentDensity: density,
      colophon: blend.colophon || getColophonText(blend)
    };
  }

  window.Illuminate.Blend = {
    ANCHORS,
    STYLE_KEYS,
    clamp01,
    normalizeWeights,
    computeBlendedTokens,
    getColophonText
  };
})();
