window.Illuminate = window.Illuminate || {};

(function () {
  // Deterministic hash + PRNG so every unique text passage generates a one-of-a-kind border
  function hashText(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'illuminate');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pickStrokeWidth(weight) {
    if (weight === 'delicate') return 1.3;
    if (weight === 'bold') return 2.6;
    return 1.9;
  }

  // Strict whitelist sanitizer for AI-generated inline SVG markup (XSS-safe & zero-image)
  const ALLOWED_TAGS = new Set(['g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line']);
  const ALLOWED_ATTRS = new Set([
    'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
    'width', 'height', 'points', 'fill', 'stroke', 'stroke-width',
    'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray',
    'opacity', 'fill-opacity', 'stroke-opacity', 'transform', 'class'
  ]);

  function sanitizeSvgNode(node, doc) {
    const out = [];
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType !== 1) continue;
      const tag = child.tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) continue;

      const cleanEl = doc.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        const val = String(attr.value || '');
        if (!ALLOWED_ATTRS.has(name)) continue;
        // Disallow any external/data/script references
        if (/(url\(|data:|javascript:|http:|https:)/i.test(val)) continue;
        if (name === 'class') continue;
        cleanEl.setAttribute(name, val);
      }

      const nested = sanitizeSvgNode(child, doc);
      for (const n of nested) cleanEl.appendChild(n);
      out.push(cleanEl);
    }
    return out;
  }

  function sanitizeSvgMarkup(rawMarkup) {
    if (!rawMarkup || typeof rawMarkup !== 'string') return '';
    try {
      const parser = new DOMParser();
      const parsed = parser.parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${rawMarkup}</svg>`,
        'image/svg+xml'
      );
      if (parsed.querySelector('parsererror')) return '';
      const root = parsed.documentElement;
      const safeNodes = sanitizeSvgNode(root, document);
      if (!safeNodes.length) return '';
      return safeNodes.map((n) => n.outerHTML).join('');
    } catch (_) {
      return '';
    }
  }

  function rosette(cx, cy, petals, outerR, innerR, fill, stroke, strokeW, rotationDeg) {
    const out = [];
    const rot = rotationDeg || 0;
    for (let i = 0; i < petals; i++) {
      const a = rot + (360 / petals) * i;
      out.push(
        `<ellipse cx="${cx}" cy="${cy - innerR}" rx="${(outerR * 0.42).toFixed(1)}" ry="${(outerR * 0.62).toFixed(1)}" ` +
        `fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" ` +
        `transform="rotate(${a.toFixed(1)} ${cx} ${cy})" />`
      );
    }
    return out.join('');
  }

  function starGlyph(cx, cy, r, fill, stroke) {
    const inner = r * 0.36;
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i - Math.PI / 2;
      const rad = i % 2 === 0 ? r : inner;
      pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
    }
    return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="0.7" />`;
  }

  function leaf(x, y, scale, angle, fill, veinColor) {
    return (
      `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${scale.toFixed(2)})">` +
      `<path d="M0 0 C-7 -10 -5 -22 0 -30 C5 -22 7 -10 0 0 Z" fill="${fill}" opacity="0.92" />` +
      `<path d="M0 -2 L0 -26" stroke="${veinColor}" stroke-width="0.9" stroke-linecap="round" opacity="0.55" />` +
      `</g>`
    );
  }

  // Curated pure-SVG topic micro-illustrations (centered inside 0 0 40 40)
  // Used for instant local rendering & fallback whenever Gemini custom SVG isn't supplied.
  const TOPIC_ICONS = {
    astrolabe: (c) => `
      <circle cx="20" cy="20" r="14" stroke="${c.gold}" stroke-width="2" fill="none" />
      <circle cx="20" cy="20" r="9.5" stroke="${c.goldLight}" stroke-width="1.2" fill="none" stroke-dasharray="2 2" />
      <line x1="20" y1="3" x2="20" y2="37" stroke="${c.secondary}" stroke-width="1.3" />
      <line x1="6" y1="20" x2="34" y2="20" stroke="${c.secondary}" stroke-width="1.3" />
      <line x1="10" y1="30" x2="30" y2="10" stroke="${c.goldLight}" stroke-width="2" stroke-linecap="round" />
      <circle cx="20" cy="20" r="2.8" fill="${c.primary}" stroke="${c.goldLight}" stroke-width="0.8" />
    `,
    moon: (c) => `
      <path d="M24 7 A13 13 0 1 0 24 33 A9.5 9.5 0 1 1 24 7 Z" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="1" />
      ${starGlyph(28, 14, 4.2, c.goldLight, c.goldDark)}
    `,
    star: (c) => `
      ${starGlyph(20, 20, 14, c.goldLight, c.goldDark)}
      <circle cx="20" cy="20" r="3.4" fill="${c.primary}" />
    `,
    lantern: (c) => `
      <path d="M16 9 L24 9 L27 16 L27 29 L13 29 L13 16 Z" fill="${c.goldLight}" fill-opacity="0.45" stroke="${c.ink}" stroke-width="1.6" />
      <path d="M15 9 Q20 2 25 9" stroke="${c.goldDark}" stroke-width="1.6" fill="none" />
      <path d="M20 25 Q17 20 20 16 Q23 20 20 25 Z" fill="${c.primary}" />
      <rect x="11" y="29" width="18" height="3.5" rx="1" fill="${c.goldDark}" />
    `,
    frost: (c) => `
      <line x1="20" y1="5" x2="20" y2="35" stroke="${c.secondaryLight}" stroke-width="1.8" stroke-linecap="round" />
      <line x1="7" y1="12.5" x2="33" y2="27.5" stroke="${c.secondaryLight}" stroke-width="1.8" stroke-linecap="round" />
      <line x1="33" y1="12.5" x2="7" y2="27.5" stroke="${c.secondaryLight}" stroke-width="1.8" stroke-linecap="round" />
      <circle cx="20" cy="20" r="3.2" fill="${c.goldLight}" stroke="${c.secondary}" stroke-width="0.9" />
    `,
    rose: (c) => `
      ${rosette(20, 20, 7, 10, 5.2, c.primaryLight, c.primary, 0.9, 10)}
      ${rosette(20, 20, 5, 6.2, 2.8, c.primary, c.goldDark, 0.7, 25)}
      <circle cx="20" cy="20" r="3" fill="${c.goldLight}" />
    `,
    quill: (c) => `
      <path d="M9 33 C12 21 20 11 32 6 C30 16 24 24 14 28 Z" fill="${c.goldLight}" stroke="${c.primary}" stroke-width="1.4" />
      <path d="M8 34 L27 12" stroke="${c.ink}" stroke-width="1.6" stroke-linecap="round" />
      <line x1="16" y1="22" x2="21" y2="20" stroke="${c.primary}" stroke-width="1" />
    `,
    inkwell: (c) => `
      <rect x="14" y="10" width="12" height="5" rx="1.5" fill="${c.goldDark}" />
      <path d="M13 15 L27 15 L31 32 Q31 34 28 34 L12 34 Q9 34 9 32 Z" fill="${c.secondary}" stroke="${c.goldLight}" stroke-width="1.2" />
      <circle cx="20" cy="24" r="3" fill="${c.goldLight}" opacity="0.65" />
    `,
    honey: (c) => `
      <polygon points="20,6 28,11 28,20 20,25 12,20 12,11" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="1.2" />
      <polygon points="12,20 20,25 20,34 12,29" fill="${c.gold}" stroke="${c.goldDark}" stroke-width="1.1" />
      <polygon points="28,20 28,29 20,34 20,25" fill="${c.primaryLight}" stroke="${c.goldDark}" stroke-width="1.1" />
    `,
    shutter: (c) => `
      <rect x="8" y="8" width="10" height="24" rx="1" fill="${c.leaf}" stroke="${c.goldDark}" stroke-width="1.2" />
      <rect x="22" y="8" width="10" height="24" rx="1" fill="${c.leaf}" stroke="${c.goldDark}" stroke-width="1.2" />
      <line x1="10" y1="14" x2="16" y2="14" stroke="${c.goldLight}" stroke-width="1.2" />
      <line x1="10" y1="20" x2="16" y2="20" stroke="${c.goldLight}" stroke-width="1.2" />
      <line x1="10" y1="26" x2="16" y2="26" stroke="${c.goldLight}" stroke-width="1.2" />
      <line x1="24" y1="14" x2="30" y2="14" stroke="${c.goldLight}" stroke-width="1.2" />
      <line x1="24" y1="20" x2="30" y2="20" stroke="${c.goldLight}" stroke-width="1.2" />
      <line x1="24" y1="26" x2="30" y2="26" stroke="${c.goldLight}" stroke-width="1.2" />
      <circle cx="20" cy="20" r="2.8" fill="${c.goldLight}" />
    `,
    ship: (c) => `
      <path d="M20 7 L20 25 L31 23 Z" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="1" />
      <path d="M18 11 L18 25 L10 24 Z" fill="${c.parchment || '#f7efdc'}" stroke="${c.secondary}" stroke-width="1" />
      <path d="M7 26 L33 26 L28 33 L12 33 Z" fill="${c.secondary}" stroke="${c.gold}" stroke-width="1.2" />
      <path d="M5 35 Q12 32 20 35 T35 35" stroke="${c.secondaryLight}" stroke-width="1.6" fill="none" />
    `,
    gull: (c) => `
      <path d="M5 23 Q12 12 20 21 Q28 12 35 23" stroke="${c.secondary}" stroke-width="2.4" stroke-linecap="round" fill="none" />
      <path d="M9 17 Q14 10 20 15 Q26 10 31 17" stroke="${c.gold}" stroke-width="1.4" stroke-linecap="round" fill="none" opacity="0.8" />
    `,
    wave: (c) => `
      <path d="M4 18 Q12 8 20 18 T36 18" stroke="${c.secondary}" stroke-width="2.2" fill="none" stroke-linecap="round" />
      <path d="M4 26 Q12 16 20 26 T36 26" stroke="${c.gold}" stroke-width="1.8" fill="none" stroke-linecap="round" />
      <circle cx="20" cy="11" r="2" fill="${c.goldLight}" />
    `,
    compass: (c) => `
      <circle cx="20" cy="20" r="14" stroke="${c.gold}" stroke-width="1.8" fill="none" />
      <path d="M20 5 L23.5 16.5 L35 20 L23.5 23.5 L20 35 L16.5 23.5 L5 20 L16.5 16.5 Z" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.9" />
      <circle cx="20" cy="20" r="3" fill="${c.primary}" />
    `,
    anchor: (c) => `
      <circle cx="20" cy="9" r="3" stroke="${c.gold}" stroke-width="1.8" fill="none" />
      <line x1="20" y1="12" x2="20" y2="33" stroke="${c.secondary}" stroke-width="2.2" />
      <line x1="12" y1="16" x2="28" y2="16" stroke="${c.secondary}" stroke-width="2" stroke-linecap="round" />
      <path d="M9 26 Q20 37 31 26" stroke="${c.secondary}" stroke-width="2.2" fill="none" stroke-linecap="round" />
    `,
    pine: (c) => `
      <polygon points="20,5 12,17 28,17" fill="${c.leaf}" stroke="${c.goldDark}" stroke-width="0.8" />
      <polygon points="20,12 10,25 30,25" fill="${c.leafLight}" stroke="${c.leaf}" stroke-width="0.8" />
      <polygon points="20,19 8,32 32,32" fill="${c.leaf}" stroke="${c.goldDark}" stroke-width="0.8" />
      <rect x="17.5" y="32" width="5" height="5" fill="${c.ink}" />
    `,
    mountain: (c) => `
      <polygon points="4,32 16,11 28,32" fill="${c.secondary}" stroke="${c.goldDark}" stroke-width="0.9" />
      <polygon points="16,32 26,15 36,32" fill="${c.leaf}" stroke="${c.goldDark}" stroke-width="0.9" />
      <polygon points="16,11 12,18 20,18" fill="${c.goldLight}" opacity="0.85" />
    `,
    crown: (c) => `
      <path d="M7 29 L9 12 L16 20 L20 10 L24 20 L31 12 L33 29 Z" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="1.3" />
      <circle cx="9" cy="11" r="2" fill="${c.primary}" />
      <circle cx="20" cy="9" r="2.3" fill="${c.secondary}" />
      <circle cx="31" cy="11" r="2" fill="${c.primary}" />
    `,
    book: (c) => `
      <path d="M6 10 Q13 7 20 11 Q27 7 34 10 L34 30 Q27 27 20 31 Q13 27 6 30 Z" fill="${c.goldLight}" fill-opacity="0.4" stroke="${c.secondary}" stroke-width="1.6" />
      <line x1="20" y1="11" x2="20" y2="31" stroke="${c.goldDark}" stroke-width="1.6" />
      <line x1="10" y1="16" x2="17" y2="16" stroke="${c.primary}" stroke-width="1.1" />
      <line x1="10" y1="21" x2="17" y2="21" stroke="${c.primary}" stroke-width="1.1" />
      <line x1="23" y1="16" x2="30" y2="16" stroke="${c.primary}" stroke-width="1.1" />
      <line x1="23" y1="21" x2="30" y2="21" stroke="${c.primary}" stroke-width="1.1" />
    `,
    flame: (c) => `
      <path d="M20 5 C28 14 31 21 27 29 C24 34 16 34 13 29 C9 21 12 14 20 5 Z" fill="${c.primary}" stroke="${c.goldDark}" stroke-width="1.1" />
      <path d="M20 14 C24 19 25 23 23 27 C21.5 30 18.5 30 17 27 C15 23 16 19 20 14 Z" fill="${c.goldLight}" />
    `,
    heart: (c) => `
      <path d="M20 33 C11 26 7 20 7 14 A6.5 6.5 0 0 1 20 12 A6.5 6.5 0 0 1 33 14 C33 20 29 26 20 33 Z" fill="${c.primaryLight}" stroke="${c.primary}" stroke-width="1.4" />
      <circle cx="15" cy="14" r="1.8" fill="${c.goldLight}" opacity="0.85" />
    `,
    music: (c) => `
      <circle cx="13" cy="27" r="4.5" fill="${c.primary}" stroke="${c.goldDark}" stroke-width="1" />
      <circle cx="27" cy="24" r="4.5" fill="${c.primary}" stroke="${c.goldDark}" stroke-width="1" />
      <path d="M17 27 L17 11 L31 8 L31 24" stroke="${c.ink}" stroke-width="2" fill="none" />
      <line x1="17" y1="15" x2="31" y2="12" stroke="${c.gold}" stroke-width="2.2" />
    `,
    key: (c) => `
      <circle cx="13" cy="20" r="6" stroke="${c.gold}" stroke-width="2.2" fill="none" />
      <line x1="19" y1="20" x2="34" y2="20" stroke="${c.gold}" stroke-width="2.2" stroke-linecap="round" />
      <line x1="28" y1="20" x2="28" y2="26" stroke="${c.gold}" stroke-width="2" />
      <line x1="33" y1="20" x2="33" y2="25" stroke="${c.gold}" stroke-width="2" />
    `,
    cup: (c) => `
      <path d="M10 14 L28 14 L26 27 Q25 32 19 32 Q13 32 12 27 Z" fill="${c.goldLight}" fill-opacity="0.55" stroke="${c.ink}" stroke-width="1.5" />
      <path d="M27 16 Q33 16 33 21 Q33 25 26 25" stroke="${c.ink}" stroke-width="1.5" fill="none" />
      <path d="M15 10 Q17 6 15 4" stroke="${c.primary}" stroke-width="1.2" fill="none" stroke-linecap="round" />
      <path d="M22 10 Q24 6 22 4" stroke="${c.primary}" stroke-width="1.2" fill="none" stroke-linecap="round" />
    `,
    sun: (c) => `
      <circle cx="20" cy="20" r="8" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="1.2" />
      ${rosette(20, 20, 12, 4, 12.5, c.gold, c.goldDark, 0.5, 0)}
    `,
    leaf: (c) => `
      <path d="M9 31 C9 16 17 8 31 8 C31 22 23 31 9 31 Z" fill="${c.leafLight}" stroke="${c.leaf}" stroke-width="1.4" />
      <path d="M11 29 L26 14" stroke="${c.goldLight}" stroke-width="1.3" stroke-linecap="round" />
    `
  };

  // Render either a Gemini custom topic SVG icon ({ name, svg }) or a fallback key
  function renderTopicIcon(topic, x, y, size, c) {
    const scale = (size / 40).toFixed(3);
    const half = size / 2;
    if (topic && typeof topic === 'object' && typeof topic.svg === 'string' && topic.svg.trim()) {
      return `<g transform="translate(${(x - half).toFixed(1)} ${(y - half).toFixed(1)}) scale(${scale})">${topic.svg}</g>`;
    }
    const key = String(topic || '').toLowerCase();
    const fn = TOPIC_ICONS[key] || TOPIC_ICONS.star;
    return `<g transform="translate(${(x - half).toFixed(1)} ${(y - half).toFixed(1)}) scale(${scale})">${fn(c)}</g>`;
  }

  function secondaryAccent(kind, x, y, size, c, rng) {
    if (kind === 'none') return '';
    if (kind === 'stars') return starGlyph(x, y, size * 1.1, c.goldLight, c.goldDark);
    if (kind === 'diamonds') {
      const half = size * 0.85;
      return `<rect x="${(x - half).toFixed(1)}" y="${(y - half).toFixed(1)}" width="${(half * 2).toFixed(1)}" height="${(half * 2).toFixed(1)}" rx="1" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})" fill="${rng() > 0.5 ? c.goldLight : c.secondaryLight}" stroke="${c.goldDark}" stroke-width="0.7" />`;
    }
    if (kind === 'spirals') {
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size * 0.95).toFixed(1)}" stroke="${c.gold}" stroke-width="1.1" stroke-dasharray="3 2" fill="none" /><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size * 0.35).toFixed(1)}" fill="${c.primary}" />`;
    }
    if (kind === 'buds') {
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size * 0.72).toFixed(1)}" fill="${rng() > 0.5 ? c.primaryLight : c.secondaryLight}" stroke="${c.goldLight}" stroke-width="0.65" />`;
    }
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size * 0.62).toFixed(1)}" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.6" />`;
  }

  // Shared 1:1 pixel coordinate system across corners, horizontal edges, and vertical edges
  const CORNER_SIZE = 112;
  const EDGE_THICK = 56;
  const RAIL_OUTER = 7;
  const RAIL_MID = 14;
  const RAIL_INNER = 49;
  const CENTER_SPINE = (RAIL_MID + RAIL_INNER) / 2; // 31.5
  const ICON_SIZE = 24;
  const ICON_STEP = 104;

  function cornerFrameLines(outerFrame, c, sw) {
    const dashed = outerFrame === 'dashed' ? ' stroke-dasharray="5 4"' : '';
    if (outerFrame === 'scalloped') {
      return `
        <path d="M${RAIL_OUTER} ${CORNER_SIZE} L${RAIL_OUTER} 15 Q${RAIL_OUTER} ${RAIL_OUTER} 15 ${RAIL_OUTER} L${CORNER_SIZE} ${RAIL_OUTER}" stroke="${c.primary}" stroke-width="${sw}" />
        <path d="M${RAIL_MID} ${CORNER_SIZE} L${RAIL_MID} 22 Q${RAIL_MID} ${RAIL_MID} 22 ${RAIL_MID} L${CORNER_SIZE} ${RAIL_MID}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}" />
        <path d="M${RAIL_INNER} ${CORNER_SIZE} L${RAIL_INNER} 60 Q${RAIL_INNER} ${RAIL_INNER} 60 ${RAIL_INNER} L${CORNER_SIZE} ${RAIL_INNER}" stroke="${c.secondary}" stroke-width="1" opacity="0.62" />
      `;
    }
    return `
      <path d="M${RAIL_OUTER} ${CORNER_SIZE} L${RAIL_OUTER} 15 Q${RAIL_OUTER} ${RAIL_OUTER} 15 ${RAIL_OUTER} L${CORNER_SIZE} ${RAIL_OUTER}" stroke="${c.primary}" stroke-width="${sw}" />
      <path d="M${RAIL_MID} ${CORNER_SIZE} L${RAIL_MID} 22 Q${RAIL_MID} ${RAIL_MID} 22 ${RAIL_MID} L${CORNER_SIZE} ${RAIL_MID}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} />
      <path d="M${RAIL_INNER} ${CORNER_SIZE} L${RAIL_INNER} 60 Q${RAIL_INNER} ${RAIL_INNER} 60 ${RAIL_INNER} L${CORNER_SIZE} ${RAIL_INNER}" stroke="${c.secondary}" stroke-width="1" opacity="0.62" />
    `;
  }

  function edgeFrameRails(outerFrame, isVertical, length, c, sw) {
    const dashed = outerFrame === 'dashed' ? ' stroke-dasharray="5 4"' : '';
    if (isVertical) {
      return `
        <line x1="${RAIL_OUTER}" y1="0" x2="${RAIL_OUTER}" y2="${length}" stroke="${c.primary}" stroke-width="${sw}" />
        <line x1="${RAIL_MID}" y1="0" x2="${RAIL_MID}" y2="${length}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} />
        <line x1="${RAIL_INNER}" y1="0" x2="${RAIL_INNER}" y2="${length}" stroke="${c.secondary}" stroke-width="1" opacity="0.62" />
      `;
    }
    return `
      <line x1="0" y1="${RAIL_OUTER}" x2="${length}" y2="${RAIL_OUTER}" stroke="${c.primary}" stroke-width="${sw}" />
      <line x1="0" y1="${RAIL_MID}" x2="${length}" y2="${RAIL_MID}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} />
      <line x1="0" y1="${RAIL_INNER}" x2="${length}" y2="${RAIL_INNER}" stroke="${c.secondary}" stroke-width="1" opacity="0.62" />
    `;
  }

  // Prefer Gemini-designed bespoke topicIcons ({ name, svg }); fallback to named keys if present
  function getTopicsList(design) {
    if (design && Array.isArray(design.topicIcons) && design.topicIcons.length) {
      return design.topicIcons
        .filter((item) => item && typeof item.svg === 'string' && item.svg.trim().length > 0)
        .map((item) => ({ name: item.name || 'motif', svg: sanitizeSvgMarkup(item.svg) }))
        .filter((item) => item.svg.length > 0);
    }
    if (design && Array.isArray(design.topics) && design.topics.length) {
      return design.topics.filter((t) => TOPIC_ICONS[String(t).toLowerCase()]);
    }
    return [];
  }

  // Unique topic-illustrated corner medallion (exact 1:1 112x112 pixel coordinates)
  function createCornerSVG(cornerStyle, c, density, design, seed) {
    const bd = design || {};
    const sw = pickStrokeWidth(bd.strokeWeight);

    const customCorner = bd.illustration && sanitizeSvgMarkup(bd.illustration.cornerSvg);
    if (customCorner) {
      return `
        <svg viewBox="0 0 ${CORNER_SIZE} ${CORNER_SIZE}" xmlns="http://www.w3.org/2000/svg" fill="none">
          ${cornerFrameLines(bd.outerFrame || 'double', c, sw)}
          <g class="bloom-pulse">${customCorner}</g>
        </svg>
      `;
    }

    const rng = mulberry32((seed || 12345) ^ 0x9e3779b9);
    const topics = getTopicsList(bd);
    const sec = bd.secondaryMotif || 'pearls';
    const dashed = bd.outerFrame === 'dashed' ? ' stroke-dasharray="4 4"' : '';

    // Seamless spine curve connecting vertical (31.5, 112) through medallion (31.5, 31.5) to horizontal (112, 31.5)
    const spineConnect = `
      <path d="M${CENTER_SPINE} ${CORNER_SIZE} L${CENTER_SPINE} 52" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} opacity="0.72" />
      <path d="M52 ${CENTER_SPINE} L${CORNER_SIZE} ${CENTER_SPINE}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} opacity="0.72" />
    `;

    if (topics.length > 0) {
      const mainTopic = topics[0];
      const sideA = topics[1] || topics[0];
      const sideB = topics[2] || sideA;
      return `
        <svg viewBox="0 0 ${CORNER_SIZE} ${CORNER_SIZE}" xmlns="http://www.w3.org/2000/svg" fill="none">
          ${cornerFrameLines(bd.outerFrame || 'double', c, sw)}
          ${spineConnect}
          ${renderTopicIcon(sideA, CENTER_SPINE, 82, ICON_SIZE, c, 'sway-a')}
          ${renderTopicIcon(sideB, 82, CENTER_SPINE, ICON_SIZE, c, 'sway-b')}
          <circle cx="${CENTER_SPINE}" cy="${CENTER_SPINE}" r="22" fill="${c.secondary}" fill-opacity="0.13" stroke="${c.gold}" stroke-width="1.5" />
          <circle cx="${CENTER_SPINE}" cy="${CENTER_SPINE}" r="18" fill="none" stroke="${c.primary}" stroke-width="0.85" stroke-dasharray="2.5 2.5" opacity="0.65" />
          ${renderTopicIcon(mainTopic, CENTER_SPINE, CENTER_SPINE, 30, c, 'bloom-pulse')}
          ${secondaryAccent(sec, CENTER_SPINE, 60, 2.5, c, rng)}
          ${secondaryAccent(sec, 60, CENTER_SPINE, 2.5, c, rng)}
        </svg>
      `;
    }

    const petalCount = 5 + Math.floor(rng() * 5);
    return `
      <svg viewBox="0 0 ${CORNER_SIZE} ${CORNER_SIZE}" xmlns="http://www.w3.org/2000/svg" fill="none">
        ${cornerFrameLines(bd.outerFrame || 'double', c, sw)}
        ${spineConnect}
        <g class="bloom-pulse">
          ${rosette(CENTER_SPINE, CENTER_SPINE, petalCount, 12, 6, c.primaryLight, c.primary, 0.8, Math.round(rng() * 45))}
          <circle cx="${CENTER_SPINE}" cy="${CENTER_SPINE}" r="4.5" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.9" />
        </g>
      </svg>
    `;
  }

  // Unique topic-illustrated horizontal edge border (exact 1:1 W x 56 pixel coordinates)
  function createHorizontalEdgeSVG(edgeStyle, c, density, design, seed, pixelWidth) {
    const w = Math.max(120, Math.round(pixelWidth || 620));
    const h = EDGE_THICK;
    const bd = design || {};
    const sw = pickStrokeWidth(bd.strokeWeight);

    const customH = bd.illustration && sanitizeSvgMarkup(bd.illustration.edgeHSvg);
    if (customH) {
      return `
        <svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" fill="none">
          ${edgeFrameRails(bd.outerFrame || 'double', false, w, c, sw)}
          ${customH}
        </svg>
      `;
    }

    const rng = mulberry32((seed || 12345) ^ 0x517cc1b7);
    const topics = getTopicsList(bd);
    const sec = bd.secondaryMotif || 'pearls';
    const count = Math.max(2, Math.round(w / ICON_STEP));
    const step = w / count;

    // Sine wave starts & ends cleanly at exact CENTER_SPINE so it joins corner seamlessly
    let vinePath = '';
    const samples = Math.max(32, Math.round(w / 8));
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const x = t * w;
      const y = CENTER_SPINE + Math.sin(t * Math.PI * count * 2) * 5.5;
      vinePath += (i === 0 ? 'M' : 'L') + `${x.toFixed(1)} ${y.toFixed(1)} `;
    }

    const items = [];
    for (let i = 0; i < count; i++) {
      const cx = step * (i + 0.5);
      if (topics.length > 0) {
        const icon = topics[i % topics.length];
        items.push(renderTopicIcon(icon, cx, CENTER_SPINE, ICON_SIZE, c, i % 2 === 0 ? 'sway-a' : 'sway-b'));
      } else {
        items.push(secondaryAccent(sec, cx, CENTER_SPINE, 3.8, c, rng));
      }
      if (i < count - 1) {
        items.push(secondaryAccent(sec, step * (i + 1), CENTER_SPINE, 2.5, c, rng));
      }
    }

    return `
      <svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" fill="none">
        ${edgeFrameRails(bd.outerFrame || 'double', false, w, c, sw)}
        <path d="${vinePath}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}" stroke-dasharray="${bd.outerFrame === 'dashed' ? '4 4' : 'none'}" fill="none" opacity="0.72" />
        ${items.join('')}
      </svg>
    `;
  }

  // Unique topic-illustrated vertical edge border (exact 1:1 56 x H pixel coordinates)
  function createVerticalEdgeSVG(edgeStyle, c, density, design, seed, pixelHeight) {
    const w = EDGE_THICK;
    const h = Math.max(120, Math.round(pixelHeight || 620));
    const bd = design || {};
    const sw = pickStrokeWidth(bd.strokeWeight);

    const customV = bd.illustration && sanitizeSvgMarkup(bd.illustration.edgeVSvg);
    if (customV) {
      return `
        <svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" fill="none">
          ${edgeFrameRails(bd.outerFrame || 'double', true, h, c, sw)}
          ${customV}
        </svg>
      `;
    }

    const rng = mulberry32((seed || 12345) ^ 0x27d4eb2f);
    const topics = getTopicsList(bd);
    const sec = bd.secondaryMotif || 'pearls';
    const count = Math.max(2, Math.round(h / ICON_STEP));
    const step = h / count;

    // Sine wave starts & ends cleanly at exact CENTER_SPINE so it joins corner seamlessly
    let vinePath = '';
    const samples = Math.max(32, Math.round(h / 8));
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const y = t * h;
      const x = CENTER_SPINE + Math.sin(t * Math.PI * count * 2) * 5.5;
      vinePath += (i === 0 ? 'M' : 'L') + `${x.toFixed(1)} ${y.toFixed(1)} `;
    }

    const items = [];
    for (let i = 0; i < count; i++) {
      const cy = step * (i + 0.5);
      if (topics.length > 0) {
        const icon = topics[(i + 1) % topics.length];
        items.push(renderTopicIcon(icon, CENTER_SPINE, cy, ICON_SIZE, c, i % 2 === 0 ? 'sway-b' : 'sway-a'));
      } else {
        items.push(secondaryAccent(sec, CENTER_SPINE, cy, 3.8, c, rng));
      }
      if (i < count - 1) {
        items.push(secondaryAccent(sec, CENTER_SPINE, step * (i + 1), 2.5, c, rng));
      }
    }

    return `
      <svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" fill="none">
        ${edgeFrameRails(bd.outerFrame || 'double', true, h, c, sw)}
        <path d="${vinePath}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}" stroke-dasharray="${bd.outerFrame === 'dashed' ? '4 4' : 'none'}" fill="none" opacity="0.72" />
        ${items.join('')}
      </svg>
    `;
  }

  function createDividerSVG(cornerStyle, c, compact) {
    const w = compact ? 180 : 260;
    const mid = w / 2;
    const petals = cornerStyle === 'heraldic' ? 4 : cornerStyle === 'knotwork' ? 8 : 6;
    const rot = cornerStyle === 'heraldic' ? 45 : 0;
    return `
      <svg viewBox="0 0 ${w} 30" xmlns="http://www.w3.org/2000/svg" fill="none">
        <path d="M8 15 L${mid - 26} 15" stroke="${c.gold}" stroke-width="1.3" />
        <path d="M${mid + 26} 15 L${w - 8} 15" stroke="${c.gold}" stroke-width="1.3" />
        <circle cx="8" cy="15" r="2.2" fill="${c.goldLight}" />
        <circle cx="${w - 8}" cy="15" r="2.2" fill="${c.goldLight}" />
        <path d="M${mid - 26} 15 C${mid - 16} 4 ${mid - 8} 10 ${mid} 15 C${mid + 8} 20 ${mid + 16} 26 ${mid + 26} 15" stroke="${c.secondary}" stroke-width="1.2" opacity="0.75" />
        ${rosette(mid, 15, petals, 8, 3.8, c.primaryLight, c.primary, 0.8, rot)}
        <circle cx="${mid}" cy="15" r="3" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.7" />
      </svg>
    `;
  }

  function createDropCapBgSVG(dropCapStyle, c) {
    const uid = `dcg-${dropCapStyle}`;
    const accentPattern = dropCapStyle === 'deco_fan'
      ? `
        <path d="M10 86 L48 14 L86 86 Z" fill="none" stroke="${c.gold}" stroke-width="1.3" opacity="0.6" />
        <line x1="48" y1="12" x2="48" y2="86" stroke="${c.goldLight}" stroke-width="1" opacity="0.45" />
        <line x1="12" y1="48" x2="84" y2="48" stroke="${c.goldLight}" stroke-width="1" opacity="0.45" />
        <rect x="12" y="12" width="72" height="72" fill="none" stroke="${c.goldLight}" stroke-width="1" opacity="0.55" />
        <path d="M12 22 L22 22 L22 12 M74 12 L74 22 L84 22 M12 74 L22 74 L22 84 M74 84 L74 74 L84 74" fill="none" stroke="${c.goldLight}" stroke-width="1.4" opacity="0.8" />
      `
      : dropCapStyle === 'minimal_tick'
      ? `
        <line x1="12" y1="12" x2="26" y2="12" stroke="${c.goldLight}" stroke-width="1.2" opacity="0.7" />
        <line x1="12" y1="12" x2="12" y2="26" stroke="${c.goldLight}" stroke-width="1.2" opacity="0.7" />
        <line x1="84" y1="84" x2="70" y2="84" stroke="${c.goldLight}" stroke-width="1.2" opacity="0.7" />
        <line x1="84" y1="84" x2="84" y2="70" stroke="${c.goldLight}" stroke-width="1.2" opacity="0.7" />
        <circle cx="48" cy="48" r="32" fill="none" stroke="${c.gold}" stroke-width="0.9" opacity="0.42" />
      `
      : dropCapStyle === 'knotwork'
      ? `
        <circle cx="48" cy="48" r="36" fill="none" stroke="${c.gold}" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.65" />
        <ellipse cx="48" cy="48" rx="34" ry="15" stroke="${c.goldLight}" stroke-width="1.5" opacity="0.45" transform="rotate(45 48 48)" />
        <ellipse cx="48" cy="48" rx="34" ry="15" stroke="${c.goldLight}" stroke-width="1.5" opacity="0.45" transform="rotate(-45 48 48)" />
      `
      : dropCapStyle === 'heraldic'
      ? `
        <rect x="10" y="10" width="76" height="76" stroke="${c.gold}" stroke-width="1.4" opacity="0.55" />
        <path d="M48 6 L90 48 L48 90 L6 48 Z" fill="none" stroke="${c.primaryLight}" stroke-width="1.5" opacity="0.6" />
        <circle cx="14" cy="14" r="3" fill="${c.goldLight}" opacity="0.85" />
        <circle cx="82" cy="14" r="3" fill="${c.goldLight}" opacity="0.85" />
        <circle cx="14" cy="82" r="3" fill="${c.goldLight}" opacity="0.85" />
        <circle cx="82" cy="82" r="3" fill="${c.goldLight}" opacity="0.85" />
      `
      : `
        <circle cx="48" cy="48" r="38" fill="none" stroke="${c.gold}" stroke-width="1.2" opacity="0.5" />
        ${rosette(18, 18, 5, 7, 3.2, c.primaryLight, c.primary, 0.6, 0)}
        ${rosette(78, 18, 5, 7, 3.2, c.primaryLight, c.primary, 0.6, 20)}
        ${rosette(18, 78, 5, 7, 3.2, c.primaryLight, c.primary, 0.6, 40)}
        ${rosette(78, 78, 5, 7, 3.2, c.primaryLight, c.primary, 0.6, 60)}
        <path d="M16 48 Q48 16 80 48 Q48 80 16 48 Z" fill="none" stroke="${c.goldLight}" stroke-width="1" opacity="0.38" />
      `;

    return `
      <svg class="dropcap-bg" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}" cx="35%" cy="30%" r="80%">
            <stop offset="0%" stop-color="${c.dropBg1}" />
            <stop offset="100%" stop-color="${c.dropBg2}" />
          </radialGradient>
        </defs>
        <rect width="96" height="96" fill="url(#${uid})" />
        <rect x="4" y="4" width="88" height="88" rx="3" fill="none" stroke="${c.goldLight}" stroke-width="1.2" opacity="0.7" />
        ${accentPattern}
      </svg>
    `;
  }

  function createMarginGlyphSVG(glyph, c) {
    if (!glyph || glyph === 'none') return '';
    if (glyph === 'star') {
      return `
        <svg class="margin-glyph-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
          <path d="M12 2 L14.1 9.4 L22 12 L14.1 14.6 L12 22 L9.9 14.6 L2 12 L9.9 9.4 Z" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="1" />
          <circle cx="12" cy="12" r="2.2" fill="${c.primary}" />
        </svg>
      `;
    }
    if (glyph === 'diamond') {
      return `
        <svg class="margin-glyph-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
          <rect x="6" y="6" width="12" height="12" rx="1.5" transform="rotate(45 12 12)" fill="${c.secondary}" stroke="${c.goldLight}" stroke-width="1.3" />
          <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="${c.goldLight}" />
        </svg>
      `;
    }
    if (glyph === 'leaf') {
      return `
        <svg class="margin-glyph-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
          <path d="M5 19 C5 10 11 5 19 5 C19 13 14 19 5 19 Z" fill="${c.leafLight}" stroke="${c.leaf}" stroke-width="1.2" />
          <path d="M6 18 L16 8" stroke="${c.goldLight}" stroke-width="1" stroke-linecap="round" opacity="0.85" />
        </svg>
      `;
    }
    if (glyph === 'knot') {
      return `
        <svg class="margin-glyph-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
          <ellipse cx="12" cy="12" rx="9" ry="4.5" stroke="${c.primary}" stroke-width="1.6" transform="rotate(45 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="4.5" stroke="${c.gold}" stroke-width="1.6" transform="rotate(-45 12 12)" />
          <circle cx="12" cy="12" r="2.1" fill="${c.secondary}" />
        </svg>
      `;
    }
    if (glyph === 'dagger') {
      return `
        <svg class="margin-glyph-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
          <path d="M12 3 L12 21 M6 9 L18 9" stroke="${c.primary}" stroke-width="1.8" stroke-linecap="round" />
          <circle cx="12" cy="9" r="2.3" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.8" />
        </svg>
      `;
    }
    return `
      <svg class="margin-glyph-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
        ${rosette(12, 12, 5, 6.2, 3.2, c.primaryLight, c.primary, 0.7, 0)}
        <circle cx="12" cy="12" r="2.4" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.7" />
      </svg>
    `;
  }

  function createSeparatorSVG(sepType, cornerStyle, c) {
    if (!sepType || sepType === 'none') return '';
    if (sepType === 'flourish') {
      return createDividerSVG(cornerStyle, c, true);
    }
    if (sepType === 'stars') {
      return `
        <svg class="sep-stars-svg" viewBox="0 0 120 18" xmlns="http://www.w3.org/2000/svg" fill="none">
          <path d="M36 9 L38 6 L40 9 L38 12 Z" fill="${c.secondary}" opacity="0.8" />
          <path d="M60 2 L62.2 7.2 L67.5 9 L62.2 10.8 L60 16 L57.8 10.8 L52.5 9 L57.8 7.2 Z" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.8" />
          <path d="M84 9 L86 6 L88 9 L86 12 Z" fill="${c.secondary}" opacity="0.8" />
        </svg>
      `;
    }
    if (sepType === 'line') {
      return `
        <svg class="sep-line-svg" viewBox="0 0 180 12" xmlns="http://www.w3.org/2000/svg" fill="none">
          <line x1="18" y1="6" x2="82" y2="6" stroke="${c.gold}" stroke-width="1" opacity="0.7" />
          <circle cx="90" cy="6" r="2.4" fill="${c.primary}" />
          <line x1="98" y1="6" x2="162" y2="6" stroke="${c.gold}" stroke-width="1" opacity="0.7" />
        </svg>
      `;
    }
    if (sepType === 'breath') {
      return `
        <svg class="sep-breath-svg" viewBox="0 0 24 22" xmlns="http://www.w3.org/2000/svg" fill="none">
          <line x1="12" y1="2" x2="12" y2="16" stroke="${c.gold}" stroke-width="1" opacity="0.65" />
          <circle cx="12" cy="18" r="2" fill="${c.secondary}" opacity="0.8" />
        </svg>
      `;
    }
    return '';
  }

  function createScreenMarginaliaHTML(blend, c, seed) {
    const corner = createCornerSVG(blend.cornerStyle, c, blend.ornamentDensity, blend.borderDesign, (seed || 0) + 17);
    const vine = createVerticalEdgeSVG(blend.edgeStyle, c, blend.ornamentDensity, blend.borderDesign, (seed || 0) + 31);
    return `
      <div class="screen-corner tl">${corner}</div>
      <div class="screen-corner tr">${corner}</div>
      <div class="screen-corner bl">${corner}</div>
      <div class="screen-corner br">${corner}</div>
      <div class="screen-vine left">${vine}</div>
      <div class="screen-vine right">${vine}</div>
    `;
  }

  // Unified single-SVG border frame: ONE coordinate system for all 4 corners + all 4 edges.
  // Eliminates seams, gaps, and sub-pixel offsets permanently at any zoom level or viewport size.
  function createFolioOrnamentsHTML(blend, c, seed, dims) {
    const inset = 8;
    const rawW = dims && dims.width ? dims.width : 860;
    const rawH = dims && dims.height ? dims.height : 860;
    const W = Math.max(260, Math.round(rawW - inset * 2));
    const H = Math.max(260, Math.round(rawH - inset * 2));

    const bd = (blend && blend.borderDesign) || {};
    const sw = pickStrokeWidth(bd.strokeWeight);
    const dashed = bd.outerFrame === 'dashed' ? ' stroke-dasharray="5 4"' : '';
    const topics = getTopicsList(bd);
    const sec = bd.secondaryMotif || 'pearls';
    const rng = mulberry32((seed || 12345) ^ 0x9e3779b9);

    const rOut = RAIL_OUTER;    // 7
    const rMid = RAIL_MID;      // 14
    const rIn = RAIL_INNER;     // 49
    const sp = CENTER_SPINE;    // 31.5

    // Unbroken continuous <rect> rails around the entire document perimeter
    const frameRails = `
      <rect x="${rOut}" y="${rOut}" width="${W - rOut * 2}" height="${H - rOut * 2}" rx="8" ry="8"
            stroke="${c.primary}" stroke-width="${sw}" fill="none" vector-effect="non-scaling-stroke" />
      <rect x="${rMid}" y="${rMid}" width="${W - rMid * 2}" height="${H - rMid * 2}" rx="6" ry="6"
            stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} fill="none" vector-effect="non-scaling-stroke" />
      <rect x="${rIn}" y="${rIn}" width="${W - rIn * 2}" height="${H - rIn * 2}" rx="3" ry="3"
            stroke="${c.secondary}" stroke-width="1" opacity="0.62" fill="none" vector-effect="non-scaling-stroke" />
    `;

    // Helper: build a continuous sine-wave path between two exact endpoints along CENTER_SPINE
    const cornerClear = 22; // matches corner medallion radius
    const horizLen = Math.max(40, (W - sp * 2) - cornerClear * 2);
    const vertLen = Math.max(40, (H - sp * 2) - cornerClear * 2);
    const hCount = Math.max(2, Math.round(horizLen / ICON_STEP));
    const vCount = Math.max(2, Math.round(vertLen / ICON_STEP));
    const hStep = horizLen / hCount;
    const vStep = vertLen / vCount;
    const xStart = sp + cornerClear;
    const yStart = sp + cornerClear;

    function buildWaveH(yBase, phaseSign) {
      const n = Math.max(32, Math.round(horizLen / 8));
      let d = '';
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = xStart + t * horizLen;
        const y = yBase + phaseSign * Math.sin(t * Math.PI * hCount * 2) * 5.2;
        d += (i === 0 ? 'M' : 'L') + `${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      return d;
    }

    function buildWaveV(xBase, phaseSign) {
      const n = Math.max(32, Math.round(vertLen / 8));
      let d = '';
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const y = yStart + t * vertLen;
        const x = xBase + phaseSign * Math.sin(t * Math.PI * vCount * 2) * 5.2;
        d += (i === 0 ? 'M' : 'L') + `${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      return d;
    }

    // Continuous perimeter vine touching all 4 corner medallions at their exact centers
    const vines = `
      <path d="${buildWaveH(sp, 1)}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} fill="none" opacity="0.72" />
      <path d="${buildWaveH(H - sp, -1)}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} fill="none" opacity="0.72" />
      <path d="${buildWaveV(sp, 1)}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} fill="none" opacity="0.72" />
      <path d="${buildWaveV(W - sp, -1)}" stroke="${c.gold}" stroke-width="${(sw * 0.72).toFixed(2)}"${dashed} fill="none" opacity="0.72" />
    `;

    // Uniform 1:1 topic icons along all 4 edges
    const edgeIcons = [];
    for (let i = 0; i < hCount; i++) {
      const cx = xStart + hStep * (i + 0.5);
      const topIcon = topics.length ? topics[i % topics.length] : null;
      const botIcon = topics.length ? topics[(i + 1) % topics.length] : null;
      edgeIcons.push(
        topIcon
          ? renderTopicIcon(topIcon, cx, sp, ICON_SIZE, c, i % 2 === 0 ? 'sway-a' : 'sway-b')
          : secondaryAccent(sec, cx, sp, 3.8, c, rng)
      );
      edgeIcons.push(
        botIcon
          ? renderTopicIcon(botIcon, cx, H - sp, ICON_SIZE, c, i % 2 === 0 ? 'sway-b' : 'sway-a')
          : secondaryAccent(sec, cx, H - sp, 3.8, c, rng)
      );
      if (i < hCount - 1) {
        const bx = xStart + hStep * (i + 1);
        edgeIcons.push(secondaryAccent(sec, bx, sp, 2.5, c, rng));
        edgeIcons.push(secondaryAccent(sec, bx, H - sp, 2.5, c, rng));
      }
    }

    for (let i = 0; i < vCount; i++) {
      const cy = yStart + vStep * (i + 0.5);
      const leftIcon = topics.length ? topics[(i + 1) % topics.length] : null;
      const rightIcon = topics.length ? topics[(i + 2) % topics.length] : null;
      edgeIcons.push(
        leftIcon
          ? renderTopicIcon(leftIcon, sp, cy, ICON_SIZE, c, i % 2 === 0 ? 'sway-b' : 'sway-a')
          : secondaryAccent(sec, sp, cy, 3.8, c, rng)
      );
      edgeIcons.push(
        rightIcon
          ? renderTopicIcon(rightIcon, W - sp, cy, ICON_SIZE, c, i % 2 === 0 ? 'sway-a' : 'sway-b')
          : secondaryAccent(sec, W - sp, cy, 3.8, c, rng)
      );
      if (i < vCount - 1) {
        const by = yStart + vStep * (i + 1);
        edgeIcons.push(secondaryAccent(sec, sp, by, 2.5, c, rng));
        edgeIcons.push(secondaryAccent(sec, W - sp, by, 2.5, c, rng));
      }
    }

    // 4 Corner medallions anchored on exact (sp, sp) coordinates
    const corners = [
      [sp, sp],
      [W - sp, sp],
      [sp, H - sp],
      [W - sp, H - sp]
    ];
    const mainTopic = topics.length ? topics[0] : null;
    const cornerMarkup = corners
      .map(([cx, cy], idx) => {
        if (blend.cornerStyle === 'minimal_tick') {
          const sx = idx % 2 === 0 ? 1 : -1;
          const sy = idx < 2 ? 1 : -1;
          return `
            <circle cx="${cx}" cy="${cy}" r="18" fill="${c.parchment || '#f6eedc'}" />
            <path d="M${cx - sx * 10} ${cy} L${cx + sx * 10} ${cy} M${cx} ${cy - sy * 10} L${cx} ${cy + sy * 10}" stroke="${c.gold}" stroke-width="1.1" />
            <circle cx="${cx}" cy="${cy}" r="3.2" fill="${c.primary}" />
          `;
        }
        if (blend.cornerStyle === 'deco_fan') {
          const inner = mainTopic
            ? renderTopicIcon(mainTopic, cx, cy, 24, c, 'bloom-pulse')
            : `<rect x="${cx - 7}" y="${cy - 7}" width="14" height="14" transform="rotate(45 ${cx} ${cy})" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.9" />`;
          return `
            <circle cx="${cx}" cy="${cy}" r="22" fill="${c.parchment || '#f6eedc'}" />
            <rect x="${cx - 18}" y="${cy - 18}" width="36" height="36" fill="${c.secondary}" fill-opacity="0.12" stroke="${c.gold}" stroke-width="1.4" />
            <rect x="${cx - 14}" y="${cy - 14}" width="28" height="28" transform="rotate(45 ${cx} ${cy})" fill="none" stroke="${c.primary}" stroke-width="1" opacity="0.8" />
            ${inner}
          `;
        }
        const inner = mainTopic
          ? renderTopicIcon(mainTopic, cx, cy, 30, c, 'bloom-pulse')
          : `<g class="bloom-pulse">${rosette(cx, cy, 6, 11, 5.5, c.primaryLight, c.primary, 0.8, 0)}<circle cx="${cx}" cy="${cy}" r="4.2" fill="${c.goldLight}" stroke="${c.goldDark}" stroke-width="0.9" /></g>`;
        return `
          <circle cx="${cx}" cy="${cy}" r="22" fill="${c.parchment || '#f6eedc'}" />
          <circle cx="${cx}" cy="${cy}" r="22" fill="${c.secondary}" fill-opacity="0.14" stroke="${c.gold}" stroke-width="1.5" />
          <circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${c.primary}" stroke-width="0.85" stroke-dasharray="2.5 2.5" opacity="0.65" />
          ${inner}
        `;
      })
      .join('');

    return `
      <svg class="folio-frame-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" fill="none">
        ${frameRails}
        ${vines}
        ${edgeIcons.join('')}
        ${cornerMarkup}
      </svg>
    `;
  }

  window.Illuminate.Ornaments = {
    hashText,
    sanitizeSvgMarkup,
    TOPIC_KEYS: Object.keys(TOPIC_ICONS),
    createCornerSVG,
    createHorizontalEdgeSVG,
    createVerticalEdgeSVG,
    createDividerSVG,
    createDropCapBgSVG,
    createMarginGlyphSVG,
    createSeparatorSVG,
    createScreenMarginaliaHTML,
    createFolioOrnamentsHTML
  };
})();
