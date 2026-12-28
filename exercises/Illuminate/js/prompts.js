window.Illuminate = window.Illuminate || {};

(function () {
  const STORAGE_KEY_VERSIONS = 'illuminate_prompt_versions_v1';
  const STORAGE_KEY_ACTIVE = 'illuminate_prompt_active_id_v1';

  const DEFAULT_TEMPLATE = [
    'You are an interpreter of literature and a contemporary graphic design artist deeply inspired by medieval illuminated manuscripts.',
    'Your task is NOT to produce a uniform page. Design a bespoke, content-driven editorial layout that blends medieval illumination with modern graphic design.',
    '',
    'PART 1 — Overall blend of the five traditions (never treat them as rigid presets):',
    '- Floral Renaissance: warm ivory, dusty rose, verdigris teal, botanical vines & blossoms (emotional warmth, beauty, clarity, nature).',
    '- Gothic Vellum: aged golden vellum, crimson, ultramarine lapis, blackletter, heraldic diamonds & ivy berries (archaic diction, solemnity, drama, archival authority, irregular/period spelling).',
    '- Celtic Insular: pale calfskin, forest emerald, russet ochre, antique bronze, interlaced geometric knotwork (logic, structure, philosophy, northern/wilderness place, long rhythmic sentences).',
    '- Art Deco Illuminated: champagne alabaster, peacock jade-teal, smoked obsidian, burnished brass, stepped geometric sunbursts & symmetry (architecture, glamour, urban nights, precision, elegance, theatrical drama).',
    '- Modern Minimalism Illuminated: crisp cotton off-white, refined slate, whisper champagne hairline rules, generous negative space & quiet monastic restraint (clarity, brevity, calm reflection, contemporary essays, technical focus).',
    '',
    'PART 2 — Creative Grid or Flow Composition (YOU decide):',
    '- Set "composition" to "grid" (a 12-column asymmetric CSS grid across rows) or "flow" (a refined single-column stacked flow).',
    '- Uneven, expressive grid rows are ENCOURAGED! Examples: 3+9, 8+4, 5+7, 7+5, 4+4+4, or 12 full-width.',
    '- Do NOT feel bound to break only by paragraphs or sentences! You may break ANY emphatic segment out as its own visual component:',
    '  * kind: "single_letter" — a single sculptural illuminated letter (e.g. "W" or "A") in a "medallion" tile (colSpan 3), followed by the rest of the text in the next segment!',
    '  * kind: "hero_word" — a single emphatic word (e.g. "constellation", "wondrous", "silence", "gold") standing alone in a "monolith" or "framed" tile (colSpan 3-5)!',
    '  * kind: "hero_phrase" — a vivid short phrase broken into its own "framed", "tile", or "pullquote" cell!',
    '  * kind: "segment" — any normal sentence or clause chunk.',
    '  * kind: "heading" | "subheading" | "divider" — preserve markdown headings/dividers (colSpan 12).',
    '- For "borderDesign.topicIcons": invent 3 to 5 original, topic-specific border icons/illustrations drawn directly from the actual subjects, objects, imagery, and themes in the text. Do NOT rely on generic presets — design each icon yourself as clean inline SVG primitives inside a 0 0 40 40 viewBox.',
    '- CRITICAL RULE: Concatenating the "text" fields of all body segments (excluding heading/subheading/divider) MUST preserve EVERY word and character of the original body text in exact reading order. Do NOT skip, rewrite, or duplicate any word!',
    '',
    'Available options per segment:',
    '- colSpan: integer 3..12 (aim for adjacent row spans to add up cleanly to 12 when using "grid")',
    '- layout: "flowing" | "framed" | "pullquote" | "sidebar" | "band" | "whisper" | "coda" | "tile" | "monolith" | "medallion"',
    '- align: "start" | "center" | "stretch"',
    '- initialStyle: "none" | "dropcap" | "float_gilded" | "badge" | "rubric"',
    '- marginGlyph: "none" | "leaf" | "star" | "diamond" | "flower" | "knot" | "dagger"',
    '- separatorAfter: "none" | "line" | "flourish" | "stars" | "breath"',
    '- highlights: 0 to 4 exact verbatim substrings from that segment\'s text, each with style:',
    '  "gilded" | "rubric" | "boxed" | "underline_wave" | "underline_double" | "halo" | "drop_letter" | "bracket" | "spaced_caps" | "italic_accent"',
    '',
    'Return ONLY one valid JSON object with this exact shape:',
    '{',
    '  "weights": { "renaissance": 0.0-1.0, "gothic": 0.0-1.0, "celtic": 0.0-1.0, "deco": 0.0-1.0, "minimal": 0.0-1.0 },',
    '  "cornerStyle": "floral" | "heraldic" | "knotwork" | "deco_fan" | "minimal_tick",',
    '  "edgeStyle": "vines" | "ivy_berries" | "braid",',
    '  "dropCapStyle": "floral" | "heraldic" | "knotwork" | "deco_fan" | "minimal_tick",',
    '  "typography": "humanist" | "blackletter" | "insular" | "deco" | "minimal",',
    '  "ruleStyle": "double_gilded" | "rubricated" | "beaded" | "stepped_deco" | "hairline",',
    '  "borderDesign": {',
    '    "motif": "botanical" | "celestial" | "geometric" | "heraldic" | "nautical" | "archival",',
    '    "rhythm": "flowing" | "tight" | "sparse" | "ornate",',
    '    "strokeWeight": "delicate" | "medium" | "bold",',
    '    "secondaryMotif": "stars" | "buds" | "diamonds" | "pearls" | "spirals" | "none",',
    '    "outerFrame": "single" | "double" | "dashed" | "scalloped",',
    '    "accentBeads": true | false,',
    '    "topicIcons": [',
    '      {',
    '        "name": "short name of a topic/object you chose from the text",',
    '        "svg": "inline SVG inner elements (NO outer <svg> tag) drawn in a 0 0 40 40 viewBox using only path, circle, ellipse, rect, polygon, polyline, line, g primitives and hex colors"',
    '      }',
    '    ]',
    '  },',
    '  "agePatina": 0.0-1.0,',
    '  "ornamentDensity": 0.2-1.0,',
    '  "signals": { "emotion": 0.0-1.0, "logic": 0.0-1.0, "oldFashioned": 0.0-1.0, "spellingIrregularity": 0.0-1.0 },',
    '  "composition": "grid" | "flow",',
    '  "segments": [',
    '    {',
    '      "kind": "heading",',
    '      "text": "Exact heading text",',
    '      "colSpan": 12,',
    '      "layout": "flowing",',
    '      "align": "center",',
    '      "initialStyle": "none",',
    '      "marginGlyph": "none",',
    '      "separatorAfter": "none",',
    '      "highlights": []',
    '    }',
    '  ]',
    '}',
    '',
    'TEXT TO DESIGN:',
    '{{TEXT}}'
  ].join('\n');

  function makeId() {
    return 'pv-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function loadVersions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_VERSIONS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((v) => v && typeof v.id === 'string' && typeof v.template === 'string');
        }
      }
    } catch (_) {}

    const seed = [
      {
        id: 'pv-default',
        name: 'Default Prompt',
        template: DEFAULT_TEMPLATE,
        createdAt: new Date().toISOString()
      }
    ];
    saveVersions(seed);
    localStorage.setItem(STORAGE_KEY_ACTIVE, 'pv-default');
    return seed;
  }

  function saveVersions(list) {
    localStorage.setItem(STORAGE_KEY_VERSIONS, JSON.stringify(list));
  }

  function getActiveId() {
    const versions = loadVersions();
    const saved = localStorage.getItem(STORAGE_KEY_ACTIVE);
    if (saved && versions.some((v) => v.id === saved)) {
      return saved;
    }
    const fallback = versions[0].id;
    localStorage.setItem(STORAGE_KEY_ACTIVE, fallback);
    return fallback;
  }

  function setActiveId(id) {
    const versions = loadVersions();
    if (versions.some((v) => v.id === id)) {
      localStorage.setItem(STORAGE_KEY_ACTIVE, id);
    }
  }

  function getActiveVersion() {
    const versions = loadVersions();
    const activeId = getActiveId();
    return versions.find((v) => v.id === activeId) || versions[0];
  }

  function createVersion(name, template) {
    const versions = loadVersions();
    const cleanName = (name || '').trim() || `Version ${versions.length + 1}`;
    const entry = {
      id: makeId(),
      name: cleanName,
      template: String(template || ''),
      createdAt: new Date().toISOString()
    };
    versions.push(entry);
    saveVersions(versions);
    localStorage.setItem(STORAGE_KEY_ACTIVE, entry.id);
    return entry;
  }

  function bulkImport(entries) {
    if (!Array.isArray(entries) || !entries.length) return [];
    const versions = loadVersions();
    const created = [];
    for (const item of entries) {
      if (!item || typeof item.template !== 'string') continue;
      const baseName = String(item.name || 'Imported Prompt').trim() || 'Imported Prompt';
      let uniqueName = baseName;
      let suffix = 2;
      while (versions.some((v) => v.name.toLowerCase() === uniqueName.toLowerCase())) {
        uniqueName = `${baseName} (${suffix++})`;
      }
      const entry = {
        id: makeId(),
        name: uniqueName,
        template: item.template,
        createdAt: new Date().toISOString()
      };
      versions.push(entry);
      created.push(entry);
    }
    if (created.length) {
      saveVersions(versions);
      localStorage.setItem(STORAGE_KEY_ACTIVE, created[0].id);
    }
    return created;
  }

  function renameVersion(id, newName) {
    const clean = (newName || '').trim();
    if (!clean) return false;
    const versions = loadVersions();
    const target = versions.find((v) => v.id === id);
    if (!target) return false;
    target.name = clean;
    saveVersions(versions);
    return true;
  }

  function deleteVersion(id) {
    const versions = loadVersions();
    if (versions.length <= 1) return false;
    const next = versions.filter((v) => v.id !== id);
    if (next.length === versions.length) return false;
    saveVersions(next);
    if (localStorage.getItem(STORAGE_KEY_ACTIVE) === id) {
      localStorage.setItem(STORAGE_KEY_ACTIVE, next[0].id);
    }
    return true;
  }

  function renderPrompt(template, passageText) {
    const tpl = String(template !== undefined ? template : getActiveVersion().template);
    const cleanText = String(passageText || '').trim().slice(0, 6000);
    if (tpl.includes('{{TEXT}}')) {
      return tpl.replace(/\{\{TEXT\}\}/g, cleanText);
    }
    return `${tpl.trim()}\n\nTEXT TO DESIGN:\n${cleanText}`;
  }

  // LCS line-by-line diff returning [{ type: 'same' | 'added' | 'removed', text }]
  function computeLineDiff(baseText, draftText) {
    const a = String(baseText || '').split('\n');
    const b = String(draftText || '').split('\n');
    const n = a.length;
    const m = b.length;

    // Fast path for identical content
    if (baseText === draftText) {
      return [];
    }

    // Build DP matrix for LCS
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
        }
      }
    }

    const diff = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        diff.push({ type: 'same', text: a[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        diff.push({ type: 'removed', text: a[i] });
        i++;
      } else {
        diff.push({ type: 'added', text: b[j] });
        j++;
      }
    }
    while (i < n) {
      diff.push({ type: 'removed', text: a[i++] });
    }
    while (j < m) {
      diff.push({ type: 'added', text: b[j++] });
    }
    return diff;
  }

  // Word-level inline diff returning [{ type: 'same' | 'added' | 'removed', text }]
  // Keeps whitespace and newlines intact so the entire prompt reads naturally inline.
  function computeWordDiff(baseText, draftText) {
    if (baseText === draftText) return [];
    const tokenize = (s) => String(s || '').match(/\S+|\s+/g) || [];
    const a = tokenize(baseText);
    const b = tokenize(draftText);

    // Strip common prefix and suffix for instant O(1)-ish performance on typical edits
    let prefix = 0;
    while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) {
      prefix++;
    }
    let suffixA = a.length;
    let suffixB = b.length;
    while (suffixA > prefix && suffixB > prefix && a[suffixA - 1] === b[suffixB - 1]) {
      suffixA--;
      suffixB--;
    }

    const out = [];
    if (prefix > 0) {
      out.push({ type: 'same', text: a.slice(0, prefix).join('') });
    }

    const midA = a.slice(prefix, suffixA);
    const midB = b.slice(prefix, suffixB);
    const n = midA.length;
    const m = midB.length;

    // For very large rewrites, emit removed then added directly without huge DP matrix
    if (n * m > 200000) {
      if (n > 0) out.push({ type: 'removed', text: midA.join('') });
      if (m > 0) out.push({ type: 'added', text: midB.join('') });
    } else {
      const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          if (midA[i] === midB[j]) {
            dp[i][j] = dp[i + 1][j + 1] + 1;
          } else {
            dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
          }
        }
      }
      let i = 0;
      let j = 0;
      const pushMerged = (type, token) => {
        const last = out[out.length - 1];
        if (last && last.type === type) {
          last.text += token;
        } else {
          out.push({ type, text: token });
        }
      };
      while (i < n && j < m) {
        if (midA[i] === midB[j]) {
          pushMerged('same', midA[i]);
          i++;
          j++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
          pushMerged('removed', midA[i]);
          i++;
        } else {
          pushMerged('added', midB[j]);
          j++;
        }
      }
      while (i < n) pushMerged('removed', midA[i++]);
      while (j < m) pushMerged('added', midB[j++]);
    }

    if (suffixA < a.length) {
      const tail = a.slice(suffixA).join('');
      const last = out[out.length - 1];
      if (last && last.type === 'same') {
        last.text += tail;
      } else {
        out.push({ type: 'same', text: tail });
      }
    }

    return out;
  }

  window.Illuminate.Prompts = {
    DEFAULT_TEMPLATE,
    getVersions: loadVersions,
    getActiveId,
    setActiveId,
    getActiveVersion,
    createVersion,
    bulkImport,
    renameVersion,
    deleteVersion,
    renderPrompt,
    computeLineDiff,
    computeWordDiff
  };
})();
