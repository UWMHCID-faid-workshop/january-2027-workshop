(function () {
  const { Blend, Interpreter, Prompts, Texts, Gemini, SAMPLES, Ornaments } = window.Illuminate;

  const state = {
    sampleIndex: 0,
    text: Texts ? Texts.getActiveVersion().text : SAMPLES[0].text,
    blend: null,
    plan: null,
    analyzing: false,
    promptDraft: Prompts ? Prompts.getActiveVersion().template : '',
    promptNameMode: null, // 'new' | 'rename' | 'save' | null
    textNameMode: null    // 'new' | 'rename' | 'save' | null
  };

  // DOM references
  const htmlEl = document.documentElement;
  const folioEl = document.getElementById('folio');
  const folioOrnamentsEl = document.getElementById('folio-ornaments');
  const folioInnerEl = document.getElementById('folio-inner');
  const folioHeaderOrnamentEl = document.getElementById('folio-header-ornament');
  const folioColophonEl = document.getElementById('folio-colophon');
  const manuscriptBodyEl = document.getElementById('manuscript-body');
  const statusMessageEl = document.getElementById('status-message');

  // Toolbar controls
  const illuminateBtn = document.getElementById('illuminate-btn');
  const toggleSettingsBtn = document.getElementById('toggle-settings-btn');
  const folderUploadInput = document.getElementById('folder-upload');
  const exportFolderBtn = document.getElementById('export-folder-btn');
  const promptFolderUploadInput = document.getElementById('prompt-folder-upload');
  const exportPromptFolderBtn = document.getElementById('export-prompt-folder-btn');
  const promptPanel = document.getElementById('prompt-panel');
  const promptPanelMetaEl = document.getElementById('prompt-panel-meta');
  const promptVersionSelect = document.getElementById('prompt-version-select');
  const newPromptBtn = document.getElementById('new-prompt-btn');
  const renamePromptBtn = document.getElementById('rename-prompt-btn');
  const deletePromptBtn = document.getElementById('delete-prompt-btn');
  const promptNameBar = document.getElementById('prompt-name-bar');
  const promptNameInput = document.getElementById('prompt-name-input');
  const confirmNameBtn = document.getElementById('confirm-name-btn');
  const cancelNameBtn = document.getElementById('cancel-name-btn');
  const promptInlineEditor = document.getElementById('prompt-inline-editor');
  const promptChangesBar = document.getElementById('prompt-changes-bar');
  const promptDiffCountsEl = document.getElementById('prompt-diff-counts');
  const promptStatsEl = document.getElementById('prompt-stats');
  const revertPromptBtn = document.getElementById('revert-prompt-btn');
  const savePromptBtn = document.getElementById('save-prompt-btn');
  const runPromptBtn = document.getElementById('run-prompt-btn');
  const closePromptBtn = document.getElementById('close-prompt-btn');
  const reopenPromptBtn = document.getElementById('reopen-prompt-btn');
  const reopenEditBtn = document.getElementById('reopen-edit-btn');
  const promptResizer = document.getElementById('prompt-resizer');
  const editResizer = document.getElementById('edit-resizer');
  const errorCard = document.getElementById('error-card');
  const errorTitleEl = document.getElementById('error-title');
  const errorLessonEl = document.getElementById('error-lesson');
  const errorNextEl = document.getElementById('error-next');
  const errorMetaGridEl = document.getElementById('error-meta-grid');
  const errorSnippetEl = document.getElementById('error-snippet');
  const errorDismissBtn = document.getElementById('error-dismiss-btn');
  const errorRetryBtn = document.getElementById('error-retry-btn');

  // Drawers
  const settingsDrawer = document.getElementById('settings-drawer');
  const closeSettingsBtn = document.getElementById('close-settings-btn');
  const saveSettingsBtn = document.getElementById('save-settings-btn');
  const clearSettingsBtn = document.getElementById('clear-settings-btn');
  const geminiApiKeyInput = document.getElementById('gemini-api-key-input');
  const geminiModelInput = document.getElementById('gemini-model-input');
  const settingsStatusEl = document.getElementById('settings-status');

  const editorDrawer = document.getElementById('editor-drawer');
  const closeEditorBtn = document.getElementById('close-editor-btn');
  const doneEditorBtn = document.getElementById('done-editor-btn');
  const clearTextBtn = document.getElementById('clear-text-btn');
  const textVersionSelect = document.getElementById('text-version-select');
  const newTextBtn = document.getElementById('new-text-btn');
  const renameTextBtn = document.getElementById('rename-text-btn');
  const deleteTextBtn = document.getElementById('delete-text-btn');
  const textNameBar = document.getElementById('text-name-bar');
  const textNameInput = document.getElementById('text-name-input');
  const confirmTextNameBtn = document.getElementById('confirm-text-name-btn');
  const cancelTextNameBtn = document.getElementById('cancel-text-name-btn');
  const textInlineEditor = document.getElementById('text-inline-editor');
  const textChangesBar = document.getElementById('text-changes-bar');
  const textDiffCountsEl = document.getElementById('text-diff-counts');
  const revertTextBtn = document.getElementById('revert-text-btn');
  const saveTextBtn = document.getElementById('save-text-btn');
  const editorStatsEl = document.getElementById('editor-stats');
  const dropOverlay = document.getElementById('drop-overlay');

  function escapeHTML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function countWords(text) {
    const trimmed = (text || '').trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }

  function estimateTokens(str) {
    const clean = (str || '').trim();
    if (!clean) return 0;
    return Math.ceil(clean.length / 4);
  }

  function updatePromptStats() {
    if (!promptStatsEl) return;
    const fullPrompt = getCurrentPromptText();
    const tokens = estimateTokens(fullPrompt);
    promptStatsEl.textContent = `~${tokens.toLocaleString()} ${tokens === 1 ? 'token' : 'tokens'}`;
  }

  function updateStats() {
    const words = countWords(state.text);
    editorStatsEl.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    updatePromptStats();
  }

  function setStatus(msg) {
    statusMessageEl.textContent = msg;
  }

  // Trigger a brief watercolor pigment ripple radiating from the Illuminate button
  function triggerWatercolorBloom(colors) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let originX = window.innerWidth * 0.25;
    let originY = 40;
    if (illuminateBtn) {
      const rect = illuminateBtn.getBoundingClientRect();
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }

    const wash = document.createElement('div');
    wash.className = 'watercolor-wash';
    wash.setAttribute('aria-hidden', 'true');
    wash.style.setProperty('--bloom-x', `${originX.toFixed(1)}px`);
    wash.style.setProperty('--bloom-y', `${originY.toFixed(1)}px`);
    wash.style.setProperty('--wc-primary', (colors && colors.primary) || '#b55464');
    wash.style.setProperty('--wc-secondary', (colors && colors.secondary) || '#2d6f6e');
    wash.style.setProperty('--wc-gold', (colors && colors.goldLight) || '#f2d98a');

    wash.innerHTML =
      '<span class="watercolor-bloom bloom-1"></span>' +
      '<span class="watercolor-bloom bloom-2"></span>' +
      '<span class="watercolor-bloom bloom-3"></span>';

    document.body.appendChild(wash);

    if (folioEl) {
      folioEl.classList.remove('watercolor-reveal');
      // Force reflow so repeat illuminations replay cleanly
      void folioEl.offsetWidth;
      folioEl.classList.add('watercolor-reveal');
    }

    setTimeout(() => {
      if (wash.parentNode) wash.parentNode.removeChild(wash);
      if (folioEl) folioEl.classList.remove('watercolor-reveal');
    }, 1750);
  }

  function hideErrorDiagnostic() {
    if (!errorCard) return;
    errorCard.hidden = true;
  }

  function showErrorDiagnostic(err) {
    if (!errorCard) return;
    const d = (err && err.diagnostic) || {
      category: 'Gemini Call Failed',
      lesson: 'The request to Gemini did not complete successfully.',
      nextStep: 'Inspect the technical details below and click Retry.',
      rawMessage: err && err.message ? err.message : String(err),
      timestamp: new Date().toISOString()
    };

    errorTitleEl.textContent = d.category || 'Gemini Call Failed';
    errorLessonEl.textContent = d.lesson || '';
    errorNextEl.textContent = d.nextStep ? `What to try next: ${d.nextStep}` : '';

    const rows = [
      ['Timestamp', d.timestamp],
      ['Model ID', d.model],
      ['HTTP Status', d.httpStatus !== undefined ? String(d.httpStatus) : undefined],
      ['API Status', d.apiStatus],
      ['Latency', d.latencyMs !== undefined ? `${d.latencyMs} ms` : undefined],
      ['Attempt', d.attempt !== undefined ? `${d.attempt} of 2` : undefined],
      ['Thinking Config', d.usedThinkingConfig !== undefined ? (d.usedThinkingConfig ? 'thinkingBudget: 512' : 'omitted (auto-fallback)') : undefined],
      ['Finish Reason', d.finishReason],
      ['Input Size', d.inputWords !== undefined ? `${d.inputWords} words · ${d.inputChars} chars (prompt: ${d.promptChars} chars)` : undefined],
      ['Token Usage', d.usage ? `prompt ${d.usage.promptTokenCount ?? '?'} · output ${d.usage.candidatesTokenCount ?? '?'} · thinking ${d.usage.thoughtsTokenCount ?? 0}` : undefined],
      ['Segments Returned', d.segmentCountReturned !== undefined ? String(d.segmentCountReturned) : undefined],
      ['Raw Message', d.rawMessage]
    ].filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '');

    errorMetaGridEl.innerHTML = rows
      .map(([k, v]) => `<dt>${escapeHTML(k)}</dt><dd>${escapeHTML(String(v))}</dd>`)
      .join('');

    if (d.responseSnippet) {
      errorSnippetEl.textContent = d.responseSnippet;
      errorSnippetEl.hidden = false;
    } else {
      errorSnippetEl.textContent = '';
      errorSnippetEl.hidden = true;
    }

    errorCard.hidden = false;
  }

  function getCurrentPromptText() {
    if (typeof Gemini.buildPrompt === 'function') {
      return Gemini.buildPrompt(state.text, state.promptDraft);
    }
    return state.promptDraft || '';
  }

  function renderPromptVersions() {
    if (!Prompts || !promptVersionSelect) return;
    const versions = Prompts.getVersions();
    const activeId = Prompts.getActiveId();
    promptVersionSelect.innerHTML = versions
      .map((v) => `<option value="${escapeHTML(v.id)}"${v.id === activeId ? ' selected' : ''}>${escapeHTML(v.name)}</option>`)
      .join('');
    deletePromptBtn.disabled = versions.length <= 1;
  }

  // Shared contenteditable inline-diff helpers (used by both Prompt and Text editors)
  function extractDraftFrom(el) {
    if (!el) return '';
    let out = '';
    function walk(node) {
      if (node.nodeType === 3) {
        out += node.nodeValue || '';
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toUpperCase();
      if (tag === 'DEL') return; // deleted characters are visual diff only
      if (tag === 'BR') {
        out += '\n';
        return;
      }
      const isBlock = tag === 'DIV' || tag === 'P';
      if (isBlock && out.length > 0 && !out.endsWith('\n')) {
        out += '\n';
      }
      for (const child of node.childNodes) {
        walk(child);
      }
    }
    walk(el);
    return out;
  }

  function getCaretOffset(el) {
    if (!el) return null;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.startContainer)) return null;

    let offset = 0;
    let found = false;

    function walk(node) {
      if (found) return;
      if (node === range.startContainer) {
        if (node.nodeType === 3) {
          offset += range.startOffset;
        } else {
          for (let i = 0; i < range.startOffset && i < node.childNodes.length; i++) {
            countSubtree(node.childNodes[i]);
          }
        }
        found = true;
        return;
      }
      if (node.nodeType === 3) {
        offset += (node.nodeValue || '').length;
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toUpperCase();
      if (tag === 'DEL') return;
      if (tag === 'BR') {
        offset += 1;
        return;
      }
      for (const child of node.childNodes) {
        walk(child);
        if (found) return;
      }
    }

    function countSubtree(node) {
      if (node.nodeType === 3) {
        offset += (node.nodeValue || '').length;
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toUpperCase();
      if (tag === 'DEL') return;
      if (tag === 'BR') {
        offset += 1;
        return;
      }
      for (const child of node.childNodes) countSubtree(child);
    }

    walk(el);
    return found ? offset : null;
  }

  function setCaretOffset(el, targetOffset) {
    if (!el || targetOffset === null || targetOffset === undefined) return;
    const sel = window.getSelection();
    if (!sel) return;
    let remaining = Math.max(0, targetOffset);
    let placed = false;

    function walk(node) {
      if (placed) return;
      if (node.nodeType === 3) {
        const len = (node.nodeValue || '').length;
        if (remaining <= len) {
          const r = document.createRange();
          r.setStart(node, remaining);
          r.collapse(true);
          sel.removeAllRanges();
          sel.addRange(r);
          placed = true;
          return;
        }
        remaining -= len;
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.tagName.toUpperCase() === 'DEL') return;
      for (const child of node.childNodes) {
        walk(child);
        if (placed) return;
      }
    }

    walk(el);
    if (!placed) {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  }

  function renderInlineDiffSurface(el, baseText, draftText, changesBarEl, countsEl, revertBtnEl, saveBtnEl, preserveCaretOffset) {
    if (!Prompts || !el) return;
    const isDirty = draftText !== baseText;
    const prevScrollTop = el.scrollTop;

    if (changesBarEl) changesBarEl.hidden = !isDirty;
    if (revertBtnEl) revertBtnEl.hidden = !isDirty;
    if (saveBtnEl) {
      saveBtnEl.textContent = isDirty ? 'Save New' : 'Save';
      saveBtnEl.disabled = !isDirty;
    }

    if (!isDirty) {
      el.textContent = draftText;
      if (countsEl) countsEl.textContent = '';
    } else {
      const parts = Prompts.computeWordDiff(baseText, draftText);
      let addedWords = 0;
      let removedWords = 0;
      const html = parts
        .map((part) => {
          if (part.type === 'added') {
            addedWords += (part.text.match(/\S+/g) || []).length;
            return `<mark class="diff-inline-add">${escapeHTML(part.text)}</mark>`;
          }
          if (part.type === 'removed') {
            removedWords += (part.text.match(/\S+/g) || []).length;
            return `<del class="diff-inline-del" contenteditable="false">${escapeHTML(part.text)}</del>`;
          }
          return escapeHTML(part.text);
        })
        .join('');

      if (countsEl) countsEl.textContent = `+${addedWords} / −${removedWords} words`;
      el.innerHTML = html;
    }

    el.scrollTop = prevScrollTop;
    if (preserveCaretOffset !== undefined && preserveCaretOffset !== null) {
      setCaretOffset(el, preserveCaretOffset);
    }
  }

  function renderPromptEditor(preserveCaretOffset) {
    if (!Prompts || !promptInlineEditor) return;
    const active = Prompts.getActiveVersion();
    renderInlineDiffSurface(
      promptInlineEditor,
      active.template,
      state.promptDraft,
      promptChangesBar,
      promptDiffCountsEl,
      revertPromptBtn,
      savePromptBtn,
      preserveCaretOffset
    );
    updatePromptStats();
  }

  function renderTextVersions() {
    if (!Texts || !textVersionSelect) return;
    const versions = Texts.getVersions();
    const activeId = Texts.getActiveId();
    textVersionSelect.innerHTML = versions
      .map((v) => `<option value="${escapeHTML(v.id)}"${v.id === activeId ? ' selected' : ''}>${escapeHTML(v.name)}</option>`)
      .join('');
    if (deleteTextBtn) deleteTextBtn.disabled = versions.length <= 1;
  }

  function renderTextEditor(preserveCaretOffset) {
    if (!Texts || !textInlineEditor) return;
    const active = Texts.getActiveVersion();
    renderInlineDiffSurface(
      textInlineEditor,
      active.text,
      state.text,
      textChangesBar,
      textDiffCountsEl,
      revertTextBtn,
      saveTextBtn,
      preserveCaretOffset
    );
  }

  function openTextNameBar(mode, initialValue) {
    state.textNameMode = mode;
    textNameInput.value = initialValue || '';
    textNameBar.hidden = false;
    setTimeout(() => {
      textNameInput.focus();
      textNameInput.select();
    }, 20);
  }

  function closeTextNameBar() {
    state.textNameMode = null;
    textNameBar.hidden = true;
    textNameInput.value = '';
  }

  function openNameBar(mode, initialValue) {
    state.promptNameMode = mode;
    promptNameInput.value = initialValue || '';
    promptNameBar.hidden = false;
    setTimeout(() => {
      promptNameInput.focus();
      promptNameInput.select();
    }, 20);
  }

  function closeNameBar() {
    state.promptNameMode = null;
    promptNameBar.hidden = true;
    promptNameInput.value = '';
  }

  function updatePromptPanel() {
    if (!promptInlineEditor) return;
    const cfg = Gemini.getConfig();
    promptPanelMetaEl.textContent = `Model: ${cfg.model} · low thinking (512)`;
    renderPromptVersions();
    if (document.activeElement !== promptInlineEditor) {
      renderPromptEditor();
    }
  }

  function setPromptPanelOpen(open) {
    promptPanel.classList.toggle('open', open);
    document.body.classList.toggle('prompt-panel-open', open);
    // Keep folio border 1:1 matched if available width changes
    setTimeout(syncBorderIfResized, 240);
  }

  function setEditPanelOpen(open) {
    editorDrawer.classList.toggle('open', open);
    editorDrawer.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('edit-panel-open', open);
    if (open) {
      renderTextVersions();
      renderTextEditor();
      updateStats();
      setTimeout(() => { if (textInlineEditor) textInlineEditor.focus(); }, 60);
    }
    setTimeout(syncBorderIfResized, 240);
  }

  function applyBlendAndRender() {
    if (!state.blend || !state.plan) {
      renderPlainPage();
      return;
    }

    htmlEl.setAttribute('data-render-state', 'illuminated');
    const tokens = Blend.computeBlendedTokens(state.blend);
    for (const [k, v] of Object.entries(tokens.cssVars)) {
      htmlEl.style.setProperty(k, v);
    }

    folioInnerEl.setAttribute('data-rule', state.blend.ruleStyle);
    folioHeaderOrnamentEl.innerHTML = Ornaments.createDividerSVG(state.blend.cornerStyle, tokens.colors, false);
    folioColophonEl.innerHTML =
      Ornaments.createDividerSVG(state.blend.cornerStyle, tokens.colors, true) +
      `<span class="colophon-note">${escapeHTML(tokens.colophon)}</span>`;

    // Render manuscript first so the folio's exact height is known for 1:1 pixel-matched borders
    renderManuscript(tokens.colors);
    renderFolioBorder(tokens.colors);
  }

  function renderPlainPage() {
    htmlEl.setAttribute('data-render-state', 'plain');
    folioOrnamentsEl.innerHTML = '';
    folioHeaderOrnamentEl.innerHTML = '';
    folioColophonEl.innerHTML = '';
    folioInnerEl.removeAttribute('data-rule');

    const raw = state.text.replace(/\r\n/g, '\n').trim();
    if (!raw) {
      manuscriptBodyEl.innerHTML =
        '<p class="plain-p">No text yet. Click <strong>Edit Text</strong> or open a <code>.txt</code> / <code>.md</code> file.</p>';
      return;
    }

    const blocks = raw.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    const out = [];
    for (const block of blocks) {
      if (/^[-*_]{3,}$/.test(block)) {
        out.push('<hr class="plain-hr">');
      } else if (/^#\s+/.test(block) && !block.includes('\n')) {
        out.push(`<h1 class="plain-heading">${escapeHTML(block.replace(/^#\s+/, '').trim())}</h1>`);
      } else if (/^##+\s+/.test(block) && !block.includes('\n')) {
        out.push(`<h2 class="plain-subheading">${escapeHTML(block.replace(/^##+\s+/, '').trim())}</h2>`);
      } else {
        out.push(`<p class="plain-p">${escapeHTML(block.replace(/\n/g, ' ').trim())}</p>`);
      }
    }
    manuscriptBodyEl.innerHTML = out.join('');
  }

  function invalidateIllumination() {
    state.blend = null;
    state.plan = null;
    renderPlainPage();
  }

  function renderFolioBorder(colors) {
    if (!state.blend || !state.plan) return;
    const passageSeed = Ornaments.hashText(state.text);
    const rect = folioEl.getBoundingClientRect();
    const dims = {
      width: rect.width || folioEl.clientWidth || 860,
      height: rect.height || folioEl.clientHeight || 860
    };
    folioOrnamentsEl.innerHTML = Ornaments.createFolioOrnamentsHTML(state.blend, colors, passageSeed, dims);
  }

  // Safely wrap exact matched phrases inside a sentence with bespoke CSS classes
  function applyHighlightsHTML(sentenceText, highlights) {
    if (!highlights || !highlights.length) return escapeHTML(sentenceText);

    const matches = [];
    const sorted = [...highlights].sort((a, b) => b.phrase.length - a.phrase.length);
    const lowerText = sentenceText.toLowerCase();

    for (const h of sorted) {
      if (!h.phrase) continue;
      const needle = h.phrase.toLowerCase();
      let idx = lowerText.indexOf(needle);
      if (idx === -1) continue;
      const end = idx + h.phrase.length;
      const overlaps = matches.some((m) => !(end <= m.start || idx >= m.end));
      if (!overlaps) {
        matches.push({ start: idx, end, style: h.style });
      }
    }

    if (!matches.length) return escapeHTML(sentenceText);
    matches.sort((a, b) => a.start - b.start);

    let out = '';
    let cursor = 0;
    for (const m of matches) {
      if (m.start > cursor) {
        out += escapeHTML(sentenceText.slice(cursor, m.start));
      }
      const chunk = sentenceText.slice(m.start, m.end);
      if (m.style === 'drop_letter' && chunk.length > 1) {
        out += `<span class="illum-word hl-drop_letter"><span class="mid-initial">${escapeHTML(chunk.charAt(0).toUpperCase())}</span>${escapeHTML(chunk.slice(1))}</span>`;
      } else {
        out += `<span class="illum-word hl-${escapeHTML(m.style)}">${escapeHTML(chunk)}</span>`;
      }
      cursor = m.end;
    }
    if (cursor < sentenceText.length) {
      out += escapeHTML(sentenceText.slice(cursor));
    }
    return out;
  }

  function renderBespokeManuscript(colors) {
    const raw = state.text.replace(/\r\n/g, '\n').trim();
    if (!raw) {
      manuscriptBodyEl.innerHTML =
        '<p class="empty-manuscript">The vellum awaits your words. Click <strong>Edit Text</strong> or drop a <code>.txt</code> / <code>.md</code> file to illuminate it.</p>';
      return;
    }

    if (!state.plan || !Array.isArray(state.plan.segments) || !state.plan.segments.length) {
      renderPlainPage();
      return;
    }
    const plan = state.plan;
    const isGrid = plan.composition !== 'flow';
    const wrapperClass = isGrid ? 'bespoke-grid' : 'bespoke-flow';

    const parts = [`<div class="${wrapperClass}">`];
    let lastWasDivider = false;

    for (const seg of plan.segments) {
      if (seg.kind === 'divider') {
        if (lastWasDivider) continue;
        parts.push(
          `<div class="manuscript-divider" aria-hidden="true">${Ornaments.createDividerSVG(state.blend.cornerStyle, colors, true)}</div>`
        );
        lastWasDivider = true;
        continue;
      }
      if (seg.kind === 'heading') {
        parts.push(`<h1 class="manuscript-title">${escapeHTML(seg.text.replace(/^#+\s*/, '').trim())}</h1>`);
        lastWasDivider = false;
        continue;
      }
      if (seg.kind === 'subheading') {
        parts.push(`<h2 class="manuscript-subtitle">${escapeHTML(seg.text.replace(/^#+\s*/, '').trim())}</h2>`);
        lastWasDivider = false;
        continue;
      }
      lastWasDivider = false;

      const glyphHTML = seg.marginGlyph && seg.marginGlyph !== 'none'
        ? `<span class="illum-margin-glyph" aria-hidden="true">${Ornaments.createMarginGlyphSVG(seg.marginGlyph, colors)}</span>`
        : '';

      let bodyHTML = '';
      if (seg.kind === 'single_letter') {
        const bgSVG = Ornaments.createDropCapBgSVG(state.blend.dropCapStyle, colors)
          .replace('class="dropcap-bg"', 'class="medallion-bg" preserveAspectRatio="xMidYMid slice"');
        bodyHTML = `${bgSVG}<span class="single-letter-glyph">${escapeHTML(seg.text.charAt(0).toUpperCase())}</span>`;
      } else if (seg.kind === 'hero_word') {
        bodyHTML = escapeHTML(seg.text);
      } else if (seg.initialStyle && seg.initialStyle !== 'none' && seg.text.length > 0) {
        const firstChar = seg.text.charAt(0);
        const rest = seg.text.slice(1);
        const restHTML = applyHighlightsHTML(rest, seg.highlights);
        if (seg.initialStyle === 'dropcap') {
          bodyHTML = `
            <span class="dropcap-wrap" aria-hidden="true">
              ${Ornaments.createDropCapBgSVG(state.blend.dropCapStyle, colors)}
              <span class="dropcap-letter">${escapeHTML(firstChar.toUpperCase())}</span>
            </span>${restHTML}
          `;
        } else if (seg.initialStyle === 'float_gilded') {
          bodyHTML = `<span class="initial-float-gilded" aria-hidden="true">${escapeHTML(firstChar.toUpperCase())}</span>${restHTML}`;
        } else if (seg.initialStyle === 'badge') {
          bodyHTML = `<span class="initial-badge" aria-hidden="true">${escapeHTML(firstChar.toUpperCase())}</span>${restHTML}`;
        } else if (seg.initialStyle === 'rubric') {
          bodyHTML = `<span class="initial-rubric" aria-hidden="true">${escapeHTML(firstChar.toUpperCase())}</span>${restHTML}`;
        } else {
          bodyHTML = applyHighlightsHTML(seg.text, seg.highlights);
        }
      } else {
        bodyHTML = applyHighlightsHTML(seg.text, seg.highlights);
      }

      const spanStyle = isGrid ? ` style="grid-column: span ${Math.max(3, Math.min(12, seg.colSpan || 12))}"` : '';
      const alignClass = seg.align && seg.align !== 'stretch' ? ` align-${escapeHTML(seg.align)}` : '';
      const kindClass = ` kind-${escapeHTML(seg.kind || 'segment')}`;
      const cellInner =
        `<div class="illum-sentence layout-${escapeHTML(seg.layout || 'flowing')}${kindClass}" aria-label="${escapeHTML(seg.text)}">${glyphHTML}${bodyHTML}</div>`;

      parts.push(
        isGrid
          ? `<div class="grid-cell${alignClass}"${spanStyle}>${cellInner}</div>`
          : cellInner
      );

      if (seg.separatorAfter && seg.separatorAfter !== 'none' && !lastWasDivider) {
        parts.push(
          `<div class="illum-sep" aria-hidden="true">${Ornaments.createSeparatorSVG(seg.separatorAfter, state.blend.cornerStyle, colors)}</div>`
        );
        lastWasDivider = true;
      }
    }

    parts.push('</div>');
    manuscriptBodyEl.innerHTML = parts.join('');
  }

  function renderManuscript(colors) {
    renderBespokeManuscript(colors);
  }

  async function runSemanticAnalysis() {
    if (state.analyzing) return;
    const { apiKey, model } = Gemini.getConfig();

    if (!apiKey) {
      invalidateIllumination();
      hideErrorDiagnostic();
      setStatus('Add a Gemini API key in API Settings to illuminate this text.');
      return;
    }

    if (!state.text.trim()) {
      invalidateIllumination();
      hideErrorDiagnostic();
      setStatus('Add some text to illuminate.');
      return;
    }

    state.analyzing = true;
    if (illuminateBtn) illuminateBtn.disabled = true;
    hideErrorDiagnostic();
    invalidateIllumination();
    setStatus(`Waiting for ${model} to design this page…`);

    try {
      const result = await Gemini.analyzeWithGemini(state.text, state.promptDraft);
      state.blend = result.blend;
      state.plan = result.plan;
      hideErrorDiagnostic();
      applyBlendAndRender();
      const tokens = Blend.computeBlendedTokens(state.blend);
      triggerWatercolorBloom(tokens.colors);
      setStatus(`Illuminated by ${model}.`);
    } catch (err) {
      invalidateIllumination();
      showErrorDiagnostic(err);
      const cat = err && err.diagnostic && err.diagnostic.category ? err.diagnostic.category : 'Error';
      setStatus(`Gemini call failed (${cat}). See diagnostic card below the page.`);
    } finally {
      state.analyzing = false;
      if (illuminateBtn) illuminateBtn.disabled = false;
    }
  }

  // Modal helpers (API Settings)
  function openModal(drawer, btn) {
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
  }

  function closeModal(drawer, btn) {
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    btn.setAttribute('aria-expanded', 'false');
  }

  function refreshSettingsUI() {
    const cfg = Gemini.getConfig();
    geminiApiKeyInput.value = cfg.apiKey;
    geminiModelInput.value = cfg.model;
    settingsStatusEl.textContent = cfg.apiKey
      ? `Key saved locally · model: ${cfg.model}`
      : 'No key saved — text stays unstyled until connected.';
    updatePromptPanel();
  }

  function loadFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      state.text = String(ev.target.result || '');
      renderTextEditor();
      updateStats();
      invalidateIllumination();
      updatePromptPanel();
      if (Gemini.getConfig().apiKey) {
        setStatus(`Loaded "${file.name}" (${countWords(state.text)} words). Click Illuminate to render.`);
      } else {
        setStatus(`Loaded "${file.name}". Add a Gemini API key in API Settings to illuminate it.`);
      }
    };
    reader.onerror = function () {
      setStatus('Could not read that file. Please choose a plain .txt or .md file.');
    };
    reader.readAsText(file);
  }

  // Event wiring
  if (illuminateBtn) {
    illuminateBtn.addEventListener('click', runSemanticAnalysis);
  }
  if (errorDismissBtn) {
    errorDismissBtn.addEventListener('click', hideErrorDiagnostic);
  }
  if (errorRetryBtn) {
    errorRetryBtn.addEventListener('click', runSemanticAnalysis);
  }

  closePromptBtn.addEventListener('click', () => {
    setPromptPanelOpen(false);
  });
  if (reopenPromptBtn) {
    reopenPromptBtn.addEventListener('click', () => {
      setPromptPanelOpen(true);
    });
  }

  // Prompt versioning, inline live-diff editing & CRUD events
  if (promptVersionSelect) {
    promptVersionSelect.addEventListener('change', () => {
      Prompts.setActiveId(promptVersionSelect.value);
      const active = Prompts.getActiveVersion();
      state.promptDraft = active.template;
      closeNameBar();
      renderPromptVersions();
      renderPromptEditor();
      setStatus(`Switched to prompt version "${active.name}".`);
    });
  }
  function bindInlineDiffEditor(el, getDraft, setDraft, onChanged) {
    if (!el) return;
    el.addEventListener('input', () => {
      const caret = getCaretOffset(el);
      setDraft(extractDraftFrom(el));
      onChanged(caret);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const caret = getCaretOffset(el);
        if (caret !== null) {
          const cur = getDraft();
          setDraft(cur.slice(0, caret) + '\n' + cur.slice(caret));
          onChanged(caret + 1);
        }
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        const sel = window.getSelection();
        if (!sel || !sel.isCollapsed) return;
        const caret = getCaretOffset(el);
        if (caret === null) return;
        const cur = getDraft();
        if (e.key === 'Backspace' && caret > 0) {
          e.preventDefault();
          setDraft(cur.slice(0, caret - 1) + cur.slice(caret));
          onChanged(caret - 1);
        } else if (e.key === 'Delete' && caret < cur.length) {
          e.preventDefault();
          setDraft(cur.slice(0, caret) + cur.slice(caret + 1));
          onChanged(caret);
        }
      }
    });
    el.addEventListener('paste', (e) => {
      e.preventDefault();
      const plain = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        sel.getRangeAt(0).deleteContents();
      }
      const caret = getCaretOffset(el);
      const cur = extractDraftFrom(el);
      const insertAt = caret !== null ? caret : cur.length;
      setDraft(cur.slice(0, insertAt) + plain + cur.slice(insertAt));
      onChanged(insertAt + plain.length);
    });
  }

  bindInlineDiffEditor(
    promptInlineEditor,
    () => state.promptDraft,
    (v) => { state.promptDraft = v; },
    (caret) => renderPromptEditor(caret)
  );
  if (newPromptBtn) {
    newPromptBtn.addEventListener('click', () => {
      const nextNum = Prompts.getVersions().length + 1;
      openNameBar('new', `Version ${nextNum}`);
    });
  }
  if (renamePromptBtn) {
    renamePromptBtn.addEventListener('click', () => {
      const active = Prompts.getActiveVersion();
      openNameBar('rename', active.name);
    });
  }
  if (deletePromptBtn) {
    deletePromptBtn.addEventListener('click', () => {
      const active = Prompts.getActiveVersion();
      if (Prompts.getVersions().length <= 1) return;
      Prompts.deleteVersion(active.id);
      const nextActive = Prompts.getActiveVersion();
      state.promptDraft = nextActive.template;
      closeNameBar();
      renderPromptVersions();
      renderPromptEditor();
      setStatus(`Deleted prompt version "${active.name}".`);
    });
  }
  if (savePromptBtn) {
    savePromptBtn.addEventListener('click', () => {
      const nextNum = Prompts.getVersions().length + 1;
      const active = Prompts.getActiveVersion();
      openNameBar('save', `${active.name} (v${nextNum})`);
    });
  }
  if (revertPromptBtn) {
    revertPromptBtn.addEventListener('click', () => {
      const active = Prompts.getActiveVersion();
      state.promptDraft = active.template;
      renderPromptEditor();
      setStatus(`Reverted edits back to "${active.name}".`);
    });
  }
  if (runPromptBtn) {
    runPromptBtn.addEventListener('click', () => {
      runSemanticAnalysis();
    });
  }
  function submitNameBar() {
    const name = promptNameInput.value.trim();
    if (!name) return;
    if (state.promptNameMode === 'rename') {
      const active = Prompts.getActiveVersion();
      Prompts.renameVersion(active.id, name);
      setStatus(`Renamed prompt version to "${name}".`);
    } else if (state.promptNameMode === 'new' || state.promptNameMode === 'save') {
      Prompts.createVersion(name, state.promptDraft);
      setStatus(`Saved new prompt version "${name}".`);
    }
    closeNameBar();
    renderPromptVersions();
    renderPromptEditor();
  }
  if (confirmNameBtn) confirmNameBtn.addEventListener('click', submitNameBar);
  if (cancelNameBtn) cancelNameBtn.addEventListener('click', closeNameBar);
  if (promptNameInput) {
    promptNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitNameBar();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        closeNameBar();
      }
    });
  }
  // Event wiring (illuminate / error card)

  toggleSettingsBtn.addEventListener('click', () => {
    refreshSettingsUI();
    openModal(settingsDrawer, toggleSettingsBtn);
  });
  closeSettingsBtn.addEventListener('click', () => closeModal(settingsDrawer, toggleSettingsBtn));

  saveSettingsBtn.addEventListener('click', () => {
    const cfg = Gemini.saveConfig(geminiApiKeyInput.value, geminiModelInput.value);
    refreshSettingsUI();
    closeModal(settingsDrawer, toggleSettingsBtn);
    if (cfg.apiKey) {
      setStatus(`API key saved (${cfg.model}). Click Illuminate to render.`);
    } else {
      setStatus('API key cleared — text stays unstyled until connected.');
    }
  });

  clearSettingsBtn.addEventListener('click', () => {
    Gemini.saveConfig('', geminiModelInput.value);
    refreshSettingsUI();
    setStatus('API key removed from local storage.');
  });

  if (reopenEditBtn) {
    reopenEditBtn.addEventListener('click', () => {
      setEditPanelOpen(true);
    });
  }
  closeEditorBtn.addEventListener('click', () => setEditPanelOpen(false));
  doneEditorBtn.addEventListener('click', () => {
    setEditPanelOpen(false);
    runSemanticAnalysis();
  });

  // Backdrop click & Escape to close active modal
  settingsDrawer.addEventListener('click', (e) => {
    if (e.target === settingsDrawer) closeModal(settingsDrawer, toggleSettingsBtn);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal(settingsDrawer, toggleSettingsBtn);
      setEditPanelOpen(false);
    }
  });

  // Live text editing + text version CRUD (mirrors Prompt panel)
  bindInlineDiffEditor(
    textInlineEditor,
    () => state.text,
    (v) => { state.text = v; },
    (caret) => {
      renderTextEditor(caret);
      updateStats();
      invalidateIllumination();
      updatePromptPanel();
    }
  );

  if (textVersionSelect) {
    textVersionSelect.addEventListener('change', () => {
      Texts.setActiveId(textVersionSelect.value);
      const active = Texts.getActiveVersion();
      state.text = active.text;
      closeTextNameBar();
      renderTextVersions();
      renderTextEditor();
      updateStats();
      invalidateIllumination();
      updatePromptPanel();
      setStatus(`Switched to text version "${active.name}".`);
    });
  }
  if (newTextBtn) {
    newTextBtn.addEventListener('click', () => {
      const nextNum = Texts.getVersions().length + 1;
      openTextNameBar('new', `Draft ${nextNum}`);
    });
  }
  if (renameTextBtn) {
    renameTextBtn.addEventListener('click', () => {
      const active = Texts.getActiveVersion();
      openTextNameBar('rename', active.name);
    });
  }
  if (deleteTextBtn) {
    deleteTextBtn.addEventListener('click', () => {
      const active = Texts.getActiveVersion();
      if (Texts.getVersions().length <= 1) return;
      Texts.deleteVersion(active.id);
      const nextActive = Texts.getActiveVersion();
      state.text = nextActive.text;
      closeTextNameBar();
      renderTextVersions();
      renderTextEditor();
      updateStats();
      invalidateIllumination();
      updatePromptPanel();
      setStatus(`Deleted text version "${active.name}".`);
    });
  }
  if (saveTextBtn) {
    saveTextBtn.addEventListener('click', () => {
      const nextNum = Texts.getVersions().length + 1;
      const active = Texts.getActiveVersion();
      openTextNameBar('save', `${active.name} (v${nextNum})`);
    });
  }
  if (revertTextBtn) {
    revertTextBtn.addEventListener('click', () => {
      const active = Texts.getActiveVersion();
      state.text = active.text;
      renderTextEditor();
      updateStats();
      invalidateIllumination();
      updatePromptPanel();
      setStatus(`Reverted edits back to "${active.name}".`);
    });
  }
  function submitTextNameBar() {
    const name = textNameInput.value.trim();
    if (!name) return;
    if (state.textNameMode === 'rename') {
      const active = Texts.getActiveVersion();
      Texts.renameVersion(active.id, name);
      setStatus(`Renamed text version to "${name}".`);
    } else if (state.textNameMode === 'new' || state.textNameMode === 'save') {
      Texts.createVersion(name, state.text);
      setStatus(`Saved new text version "${name}".`);
    }
    closeTextNameBar();
    renderTextVersions();
    renderTextEditor();
  }
  if (confirmTextNameBtn) confirmTextNameBtn.addEventListener('click', submitTextNameBar);
  if (cancelTextNameBtn) cancelTextNameBtn.addEventListener('click', closeTextNameBar);
  if (textNameInput) {
    textNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitTextNameBar();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        closeTextNameBar();
      }
    });
  }

  clearTextBtn.addEventListener('click', () => {
    state.text = '';
    renderTextEditor();
    updateStats();
    invalidateIllumination();
    updatePromptPanel();
    if (textInlineEditor) textInlineEditor.focus();
  });

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => resolve(String(ev.target.result || ''));
      reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
      reader.readAsText(file);
    });
  }

  async function importFolderFiles(fileList) {
    const files = Array.from(fileList || [])
      .filter((f) => /\.(txt|md)$/i.test(f.name) && !f.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    if (!files.length) {
      setStatus('No .txt or .md files found in that folder.');
      return;
    }

    const entries = [];
    for (const file of files) {
      try {
        const content = await readFileAsText(file);
        const cleanName = file.name.replace(/\.(txt|md)$/i, '').trim() || file.name;
        entries.push({ name: cleanName, text: content });
      } catch (_) {}
    }

    if (!entries.length) {
      setStatus('Could not read any .txt or .md files from that folder.');
      return;
    }

    const created = Texts.bulkImport(entries);
    if (!created.length) return;

    const first = created[0];
    state.text = first.text;
    renderTextVersions();
    renderTextEditor();
    updateStats();
    invalidateIllumination();
    updatePromptPanel();

    const countLabel = `${created.length} ${created.length === 1 ? 'file' : 'files'}`;
    if (Gemini.getConfig().apiKey) {
      setStatus(`Imported ${countLabel} from folder. Click Illuminate to render "${first.name}".`);
    } else {
      setStatus(`Imported ${countLabel} from folder into saved text options. Add a Gemini API key in API Settings to illuminate.`);
    }
  }

  function toSafeMdFilename(name, usedSet) {
    const base = String(name || 'text')
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'text';
    let candidate = `${base}.md`;
    let n = 2;
    while (usedSet.has(candidate.toLowerCase())) {
      candidate = `${base}-${n++}.md`;
    }
    usedSet.add(candidate.toLowerCase());
    return candidate;
  }

  async function exportItemsToFolder(items, getContent, labelSingular, labelPlural) {
    if (!items.length) {
      setStatus(`No saved ${labelPlural} to export.`);
      return;
    }

    const usedNames = new Set();

    // Primary path: File System Access API (Chrome / Edge)
    if (typeof window.showDirectoryPicker === 'function') {
      let dirHandle;
      try {
        dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        setStatus(`Could not open folder (${err.message || err}).`);
        return;
      }

      let exported = 0;
      for (const v of items) {
        try {
          const filename = toSafeMdFilename(v.name, usedNames);
          const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(String(getContent(v) || ''));
          await writable.close();
          exported++;
        } catch (_) {}
      }

      if (exported > 0) {
        setStatus(`Exported ${exported} ${exported === 1 ? labelSingular : labelPlural} (.md) to "${dirHandle.name}".`);
      } else {
        setStatus('Could not write any files to that folder.');
      }
      return;
    }

    // Fallback for browsers without showDirectoryPicker (Safari / Firefox)
    for (const v of items) {
      const filename = toSafeMdFilename(v.name, usedNames);
      const blob = new Blob([String(getContent(v) || '')], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    setStatus(`Downloaded ${items.length} ${items.length === 1 ? labelSingular : labelPlural} (.md) (folder picker not supported in this browser).`);
  }

  async function importPromptFolderFiles(fileList) {
    const files = Array.from(fileList || [])
      .filter((f) => /\.(txt|md)$/i.test(f.name) && !f.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    if (!files.length) {
      setStatus('No .txt or .md files found in that folder.');
      return;
    }

    const entries = [];
    for (const file of files) {
      try {
        const content = await readFileAsText(file);
        const cleanName = file.name.replace(/\.(txt|md)$/i, '').trim() || file.name;
        entries.push({ name: cleanName, template: content });
      } catch (_) {}
    }

    if (!entries.length) {
      setStatus('Could not read any .txt or .md files from that folder.');
      return;
    }

    const created = Prompts.bulkImport(entries);
    if (!created.length) return;

    const first = created[0];
    state.promptDraft = first.template;
    closeNameBar();
    renderPromptVersions();
    renderPromptEditor();
    setStatus(`Imported ${created.length} prompt ${created.length === 1 ? 'version' : 'versions'} from folder.`);
  }

  if (exportFolderBtn) {
    exportFolderBtn.addEventListener('click', () => {
      exportItemsToFolder(Texts ? Texts.getVersions() : [], (v) => v.text, 'text', 'texts');
    });
  }

  if (exportPromptFolderBtn) {
    exportPromptFolderBtn.addEventListener('click', () => {
      exportItemsToFolder(Prompts ? Prompts.getVersions() : [], (v) => v.template, 'prompt', 'prompts');
    });
  }

  if (promptFolderUploadInput) {
    promptFolderUploadInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        importPromptFolderFiles(e.target.files);
      }
      promptFolderUploadInput.value = '';
    });
  }

  if (folderUploadInput) {
    folderUploadInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        importFolderFiles(e.target.files);
      }
      folderUploadInput.value = '';
    });
  }

  // Drag & drop .txt / .md anywhere on window
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      dragDepth++;
      dropOverlay.classList.add('visible');
    }
  });
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
    }
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay.classList.remove('visible');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.remove('visible');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadFile(file);
  });

  // Keep 1:1 border scale synchronized if viewport or folio height changes
  let lastBorderKey = '';
  let resizeTimer = null;
  function syncBorderIfResized() {
    if (!state.blend || !state.plan) return;
    const w = Math.round(folioEl.clientWidth || 0);
    const h = Math.round(folioEl.clientHeight || 0);
    const key = `${w}x${h}`;
    if (w > 0 && h > 0 && key !== lastBorderKey) {
      lastBorderKey = key;
      const tokens = Blend.computeBlendedTokens(state.blend);
      renderFolioBorder(tokens.colors);
    }
  }
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(syncBorderIfResized, 60);
    });
    ro.observe(folioEl);
  } else {
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(syncBorderIfResized, 120);
    });
  }

  // Drag-to-resize for left (Prompt) and right (Edit Text) sidebars
  function initSidebarResizer(handleEl, side, cssVar, storageKey, defaultWidth) {
    if (!handleEl) return;
    const MIN_W = 260;
    const saved = Number(localStorage.getItem(storageKey));
    if (saved >= MIN_W && saved <= 760) {
      htmlEl.style.setProperty(cssVar, `${Math.round(saved)}px`);
    } else {
      htmlEl.style.setProperty(cssVar, `${defaultWidth}px`);
    }

    handleEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleEl.setPointerCapture(e.pointerId);
      handleEl.classList.add('dragging');
      document.body.classList.add('is-resizing');

      const maxW = Math.max(MIN_W + 60, Math.min(760, Math.round(window.innerWidth * 0.65)));

      function onMove(ev) {
        const rawW = side === 'left' ? ev.clientX : window.innerWidth - ev.clientX;
        const clamped = Math.max(MIN_W, Math.min(maxW, Math.round(rawW)));
        htmlEl.style.setProperty(cssVar, `${clamped}px`);
      }

      function onUp(ev) {
        handleEl.classList.remove('dragging');
        document.body.classList.remove('is-resizing');
        handleEl.removeEventListener('pointermove', onMove);
        handleEl.removeEventListener('pointerup', onUp);
        handleEl.removeEventListener('pointercancel', onUp);
        const current = parseInt(getComputedStyle(htmlEl).getPropertyValue(cssVar), 10);
        if (!Number.isNaN(current)) {
          localStorage.setItem(storageKey, String(current));
        }
        syncBorderIfResized();
      }

      handleEl.addEventListener('pointermove', onMove);
      handleEl.addEventListener('pointerup', onUp);
      handleEl.addEventListener('pointercancel', onUp);
    });
  }

  initSidebarResizer(promptResizer, 'left', '--prompt-panel-w', 'illuminate_prompt_panel_w', 340);
  initSidebarResizer(editResizer, 'right', '--edit-panel-w', 'illuminate_edit_panel_w', 360);

  // Initial boot — always start neutral white until Gemini illuminates the text
  renderPromptEditor();
  renderTextVersions();
  renderTextEditor();
  refreshSettingsUI();
  updateStats();
  setPromptPanelOpen(false);
  setEditPanelOpen(false);
  renderPlainPage();
  if (Gemini.getConfig().apiKey) {
    setStatus('Click Illuminate or Run Prompt to design this page.');
  } else {
    setStatus('Add a Gemini API key in API Settings to illuminate this text.');
  }
})();
