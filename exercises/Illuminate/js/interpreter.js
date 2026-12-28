window.Illuminate = window.Illuminate || {};

(function () {
  const VALID_COMPOSITIONS = ['grid', 'flow'];
  const VALID_KINDS = ['segment', 'hero_word', 'hero_phrase', 'single_letter', 'heading', 'subheading', 'divider'];
  const VALID_LAYOUTS = ['flowing', 'framed', 'pullquote', 'sidebar', 'band', 'whisper', 'coda', 'tile', 'monolith', 'medallion'];
  const VALID_SEPARATORS = ['none', 'line', 'flourish', 'stars', 'breath'];
  const VALID_INITIALS = ['none', 'dropcap', 'float_gilded', 'badge', 'rubric'];
  const VALID_GLYPHS = ['none', 'leaf', 'star', 'diamond', 'flower', 'knot', 'dagger'];
  const VALID_ALIGNS = ['start', 'center', 'stretch'];
  const VALID_HIGHLIGHTS = [
    'gilded',
    'rubric',
    'boxed',
    'underline_wave',
    'underline_double',
    'halo',
    'drop_letter',
    'bracket',
    'spaced_caps',
    'italic_accent'
  ];

  function splitIntoSentences(paragraph) {
    if (!paragraph) return [];
    const regex = /[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g;
    const rawMatches = paragraph.match(regex) || [paragraph];
    const merged = [];

    for (const part of rawMatches) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      if (merged.length > 0 && /\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|etc)\.$/.test(merged[merged.length - 1])) {
        merged[merged.length - 1] += ' ' + trimmed;
      } else {
        merged.push(trimmed);
      }
    }
    return merged.length ? merged : [paragraph];
  }

  function segmentText(rawText) {
    const raw = (rawText || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return [];

    const blocks = raw.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    const items = [];
    let sentenceIndex = 0;

    for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
      const block = blocks[bIdx];

      if (/^[-*_]{3,}$/.test(block)) {
        items.push({ type: 'divider', text: '' });
        continue;
      }
      if (/^#\s+/.test(block) && !block.includes('\n')) {
        items.push({ type: 'heading', text: block.replace(/^#\s+/, '').trim() });
        continue;
      }
      if (/^##+\s+/.test(block) && !block.includes('\n')) {
        items.push({ type: 'subheading', text: block.replace(/^##+\s+/, '').trim() });
        continue;
      }

      const joined = block.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
      const parts = splitIntoSentences(joined);
      for (let sIdx = 0; sIdx < parts.length; sIdx++) {
        items.push({
          type: 'sentence',
          index: sentenceIndex++,
          paraIndex: bIdx,
          isParaStart: sIdx === 0,
          isParaEnd: sIdx === parts.length - 1,
          text: parts[sIdx]
        });
      }
    }
    return items;
  }

  function pick(val, allowed, fallback) {
    return allowed.includes(val) ? val : fallback;
  }

  function clampSpan(val, fallback) {
    const n = Math.round(Number(val));
    if (Number.isNaN(n)) return fallback;
    return Math.max(3, Math.min(12, n));
  }

  function normalizeForIntegrity(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '');
  }

  // Reconcile Gemini's segments against the exact original source text so:
  // 1) A line Gemini elevates to heading/subheading is NOT treated as deleted.
  // 2) Every rendered character is sliced directly from the original verbatim text.
  // 3) Small boundary overlaps/drops never wreck an otherwise valid design.
  function normalizePlan(rawPlan, rawText) {
    if (!rawPlan || !Array.isArray(rawPlan.segments) || rawPlan.segments.length === 0) {
      throw new Error('Model response did not include any layout segments.');
    }

    const items = segmentText(rawText);
    const fullSource = items
      .filter((i) => i.type !== 'divider')
      .map((i) => i.text)
      .join(' ');
    const expectedNorm = normalizeForIntegrity(fullSource);

    const normalized = rawPlan.segments
      .filter((seg) => (seg && typeof seg.text === 'string' && seg.text.trim().length > 0) || (seg && seg.kind === 'divider'))
      .map((seg) => {
        const kind = pick(seg.kind, VALID_KINDS, 'segment');
        const rawHighlights = Array.isArray(seg.highlights) ? seg.highlights : [];
        return {
          kind,
          text: String(seg.text || ''),
          colSpan: kind === 'heading' || kind === 'subheading' || kind === 'divider'
            ? 12
            : clampSpan(seg.colSpan, kind === 'single_letter' ? 3 : kind === 'hero_word' ? 4 : 12),
          layout: pick(seg.layout, VALID_LAYOUTS, kind === 'single_letter' ? 'medallion' : kind === 'hero_word' ? 'monolith' : 'flowing'),
          align: pick(seg.align, VALID_ALIGNS, 'stretch'),
          initialStyle: pick(seg.initialStyle, VALID_INITIALS, 'none'),
          marginGlyph: pick(seg.marginGlyph, VALID_GLYPHS, 'none'),
          separatorAfter: pick(seg.separatorAfter, VALID_SEPARATORS, 'none'),
          highlights: rawHighlights
            .filter((h) => h && typeof h.phrase === 'string' && h.phrase.trim().length > 0)
            .map((h) => ({ phrase: h.phrase.trim(), style: pick(h.style, VALID_HIGHLIGHTS, 'rubric') }))
            .slice(0, 5)
        };
      });

    // Check against ALL non-divider segments (including heading/subheading elevated from source text)
    const allReturnedNorm = normalizeForIntegrity(
      normalized
        .filter((s) => s.kind !== 'divider')
        .map((s) => s.text)
        .join(' ')
    );

    if (expectedNorm.length > 0 && allReturnedNorm !== expectedNorm) {
      // Attempt safe verbatim reconciliation using each segment's anchor words in exact source order
      const reconciled = reconcileVerbatim(rawText, normalized);
      if (reconciled && reconciled.length > 0) {
        return {
          source: rawPlan.source || 'gemini',
          model: rawPlan.model,
          composition: pick(rawPlan.composition, VALID_COMPOSITIONS, 'grid'),
          segments: reconciled
        };
      }
      throw new Error('Model response altered source text. Please retry.');
    }

    return {
      source: rawPlan.source || 'gemini',
      model: rawPlan.model,
      composition: pick(rawPlan.composition, VALID_COMPOSITIONS, 'grid'),
      segments: normalized
    };
  }

  // Anchor-slice reconciliation: walks through the exact original source text and maps
  // Gemini's layout styling onto exact non-overlapping verbatim slices, guaranteeing 100% text fidelity.
  function reconcileVerbatim(rawText, segments) {
    const cleanSource = String(rawText || '').replace(/\r\n/g, '\n').trim();
    if (!cleanSource) return null;

    // Build a flat string of the original content (stripping markdown # prefixes / --- dividers only)
    const sourceItems = segmentText(cleanSource);
    const sourceBody = sourceItems
      .filter((i) => i.type !== 'divider')
      .map((i) => i.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!sourceBody) return null;
    const lowerSource = sourceBody.toLowerCase();
    const out = [];
    let cursor = 0;

    for (const seg of segments) {
      if (seg.kind === 'divider') {
        out.push(seg);
        continue;
      }
      const cleanedSeg = seg.text.replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim();
      if (!cleanedSeg) continue;

      // Skip exact duplicate characters at boundary (e.g. "W" medallion followed by "When...")
      if (cursor >= sourceBody.length) break;

      const probeLen = Math.min(cleanedSeg.length, 24);
      const probe = cleanedSeg.slice(0, probeLen).toLowerCase();
      let foundAt = lowerSource.indexOf(probe, cursor);

      // If single-letter tile was followed by full word repeating that letter, trim duplicate leading char
      if (foundAt === -1 && cursor > 0 && cleanedSeg.length > 2) {
        const altProbe = cleanedSeg.slice(1, Math.min(cleanedSeg.length, 24)).toLowerCase();
        const altAt = lowerSource.indexOf(altProbe, cursor);
        if (altAt !== -1 && altAt - cursor <= 4) {
          foundAt = altAt;
        }
      }

      if (foundAt === -1) continue;

      // Preserve any skipped verbatim gap before this segment so zero words are ever dropped
      if (foundAt > cursor) {
        const gap = sourceBody.slice(cursor, foundAt).trim();
        if (gap) {
          out.push({
            kind: 'segment',
            text: gap,
            colSpan: 12,
            layout: 'flowing',
            align: 'stretch',
            initialStyle: 'none',
            marginGlyph: 'none',
            separatorAfter: 'none',
            highlights: []
          });
        }
      }

      const endGuess = Math.min(sourceBody.length, foundAt + cleanedSeg.length);
      let slice = sourceBody.slice(foundAt, endGuess);

      // If single_letter, snap to exact single character
      if (seg.kind === 'single_letter') {
        slice = sourceBody.slice(foundAt, foundAt + 1);
      }

      const nextCursor = foundAt + slice.length;
      if (slice.trim().length > 0) {
        out.push({ ...seg, text: slice.trim() });
      }
      cursor = nextCursor;
    }

    // Append any trailing verbatim remainder so nothing at the end is ever truncated
    if (cursor < sourceBody.length) {
      const tail = sourceBody.slice(cursor).trim();
      if (tail) {
        out.push({
          kind: 'segment',
          text: tail,
          colSpan: 12,
          layout: 'flowing',
          align: 'stretch',
          initialStyle: 'none',
          marginGlyph: 'none',
          separatorAfter: 'none',
          highlights: []
        });
      }
    }

    // Verify exact 100% verbatim coverage after reconciliation
    const reconciledNorm = normalizeForIntegrity(
      out.filter((s) => s.kind !== 'divider').map((s) => s.text).join(' ')
    );
    const expectedNorm = normalizeForIntegrity(sourceBody);
    return reconciledNorm === expectedNorm ? out : null;
  }

  window.Illuminate.Interpreter = {
    VALID_COMPOSITIONS,
    VALID_KINDS,
    VALID_LAYOUTS,
    VALID_SEPARATORS,
    VALID_INITIALS,
    VALID_GLYPHS,
    VALID_HIGHLIGHTS,
    segmentText,
    normalizePlan
  };
})();
