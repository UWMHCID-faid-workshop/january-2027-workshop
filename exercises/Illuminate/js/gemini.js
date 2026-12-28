window.Illuminate = window.Illuminate || {};

(function () {
  const STORAGE_KEY_API = 'illuminate_gemini_api_key';
  const STORAGE_KEY_MODEL = 'illuminate_gemini_model';
  const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
  const DEPRECATED_MODELS = new Set(['gemini-2.5-flash']);

  function getConfig() {
    let model = (localStorage.getItem(STORAGE_KEY_MODEL) || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
    if (DEPRECATED_MODELS.has(model)) {
      model = DEFAULT_MODEL;
      localStorage.setItem(STORAGE_KEY_MODEL, model);
    }
    return {
      apiKey: (localStorage.getItem(STORAGE_KEY_API) || '').trim(),
      model
    };
  }

  function saveConfig(apiKey, model) {
    const cleanKey = (apiKey || '').trim();
    const cleanModel = (model || '').trim() || DEFAULT_MODEL;
    if (cleanKey) {
      localStorage.setItem(STORAGE_KEY_API, cleanKey);
    } else {
      localStorage.removeItem(STORAGE_KEY_API);
    }
    localStorage.setItem(STORAGE_KEY_MODEL, cleanModel);
    return { apiKey: cleanKey, model: cleanModel };
  }

  function buildPrompt(text, templateOverride) {
    const Prompts = window.Illuminate.Prompts;
    if (Prompts && typeof Prompts.renderPrompt === 'function') {
      const tpl = templateOverride !== undefined
        ? templateOverride
        : Prompts.getActiveVersion().template;
      return Prompts.renderPrompt(tpl, text);
    }
    return String(text || '').trim().slice(0, 6000);
  }

  function makeDiagnosticError(message, extra) {
    const err = new Error(message);
    err.diagnostic = Object.assign(
      {
        timestamp: new Date().toISOString(),
        category: 'Unknown Failure',
        summary: message,
        lesson: 'Generative model APIs are probabilistic remote systems. Always separate your UI state from model availability and inspect raw status codes, finish reasons, and response bodies when debugging.',
        nextStep: 'Click Retry to try the request again, or open the left Prompt panel to inspect what was sent.',
        rawMessage: message
      },
      extra || {}
    );
    return err;
  }

  function classifyHttpError(status, apiStatus, apiMessage, model) {
    const msg = String(apiMessage || '');
    if (status === 400 && /API_KEY|API key/i.test(msg)) {
      return {
        category: 'Authentication Error (HTTP 400)',
        lesson: 'Google’s endpoint rejected the key format itself before reading your prompt. In client-side prototypes, even a stray leading/trailing space or truncated paste breaks every call.',
        nextStep: 'Open API Settings, re-paste the full key from Google AI Studio, and save.'
      };
    }
    if (status === 400) {
      return {
        category: `Invalid Request / Schema Error (HTTP 400 · ${apiStatus || 'INVALID_ARGUMENT'})`,
        lesson: 'The API understood who you are, but rejected the shape of the request (for example, an unsupported parameter like thinkingConfig or an invalid response format for this model). Different Gemini models accept slightly different config fields.',
        nextStep: 'Check the Model ID in API Settings and inspect the raw API message below.'
      };
    }
    if (status === 401 || status === 403) {
      return {
        category: `Permission / Auth Denied (HTTP ${status} · ${apiStatus || 'PERMISSION_DENIED'})`,
        lesson: 'Your API key was recognized, but is blocked from calling this model or endpoint—often due to billing restrictions, disabled Generative Language API access, or HTTP referrer restrictions in Google Cloud.',
        nextStep: 'Verify key restrictions and enabled APIs in Google AI Studio / Cloud Console.'
      };
    }
    if (status === 404) {
      return {
        category: `Model Not Found or Deprecated (HTTP 404 · ${apiStatus || 'NOT_FOUND'})`,
        lesson: 'AI model lifecycles move fast: endpoints are regularly retired or renamed, and new keys are sometimes blocked from older models. Designing with a configurable Model ID prevents your prototype from being brittle.',
        nextStep: `Replace "${model}" in API Settings with an active Gemini model ID available to your key.`
      };
    }
    if (status === 429) {
      return {
        category: `Rate Limit or Quota Exhausted (HTTP 429 · ${apiStatus || 'RESOURCE_EXHAUSTED'})`,
        lesson: 'Too many requests or tokens were sent in a short window (or the key’s free-tier quota is spent). Asking a model to return both bespoke layout JSON and custom SVG markup consumes more tokens per click than plain text.',
        nextStep: 'Wait 30–60 seconds and retry, or test with a shorter passage.'
      };
    }
    if (status === 500 || status === 502 || status === 503 || status === 504) {
      return {
        category: `Temporary Server Overload (HTTP ${status} · ${apiStatus || 'UNAVAILABLE'})`,
        lesson: 'This failure is on Google’s side, not in your prompt or code. Shared cloud inference endpoints fluctuate with global demand—which is why production AI apps keep the user’s content readable while gracefully indicating unavailability.',
        nextStep: 'Wait a few seconds and click Retry.'
      };
    }
    return {
      category: `HTTP Error (${status || 'Unknown'}${apiStatus ? ' · ' + apiStatus : ''})`,
      lesson: 'The server responded with an unexpected status code outside the common auth, quota, and overload categories.',
      nextStep: 'Inspect the raw API message below to diagnose the exact cause.'
    };
  }

  function extractJsonObject(rawText, meta) {
    if (!rawText) {
      throw makeDiagnosticError('Empty response from Gemini.', Object.assign({
        category: 'Empty Model Output',
        lesson: 'A model can return HTTP 200 (success) yet still emit zero visible text—usually because of a safety filter, recitation block, or running out of output tokens during hidden thinking.',
        nextStep: 'Check the Finish Reason and Token Usage below. If finishReason is MAX_TOKENS or SAFETY, try shorter or less sensitive text.'
      }, meta));
    }
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) {
      throw makeDiagnosticError('Gemini response did not contain a JSON object.', Object.assign({
        category: 'Non-JSON Model Output',
        lesson: 'Even with responseMimeType set to application/json, LLMs can drift into prose or get cut off before emitting braces. This is why designers treat model outputs as untrusted inputs that must be parsed and validated.',
        nextStep: 'Inspect the raw response snippet below and click Retry.',
        responseSnippet: rawText.slice(0, 280)
      }, meta));
    }
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch (parseErr) {
      const cutOff = meta && meta.finishReason === 'MAX_TOKENS';
      throw makeDiagnosticError(`Invalid JSON syntax: ${parseErr.message}`, Object.assign({
        category: cutOff ? 'Truncated JSON (MAX_TOKENS)' : 'Malformed JSON Syntax',
        lesson: cutOff
          ? 'The model hit its output token ceiling mid-JSON—often because designing custom SVG path coordinates plus detailed segment-by-segment JSON for a long passage takes many tokens. Once a closing quote or brace is missing, JSON.parse fails completely.'
          : 'A single unescaped quote, trailing comma, or malformed SVG attribute string inside JSON breaks strict parsing. Notice how probabilistic text generation interacts with rigid machine-readable schemas.',
        nextStep: cutOff
          ? 'Try a shorter passage, or retry so the model produces more concise SVG markup.'
          : 'Inspect the raw response snippet below for syntax issues and click Retry.',
        responseSnippet: rawText.slice(0, 280)
      }, meta));
    }
  }

  function sanitizeEnum(val, allowed, fallback) {
    return allowed.includes(val) ? val : fallback;
  }

  async function callEndpoint(apiKey, model, prompt, useThinkingBudget) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const generationConfig = {
      temperature: 0.45,
      responseMimeType: 'application/json'
    };
    if (useThinkingBudget) {
      generationConfig.thinkingConfig = { thinkingBudget: 512 };
    }

    const callStart = performance.now();
    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig
        })
      });
    } catch (netErr) {
      const latencyMs = Math.round(performance.now() - callStart);
      throw makeDiagnosticError(netErr.message || 'Network request failed.', {
        category: 'Network / Offline / CORS Failure',
        model,
        latencyMs,
        usedThinkingConfig: useThinkingBudget,
        lesson: 'The request never received an HTTP response from Google’s servers. In browsers, this usually means you are offline, a school/campus firewall or ad-blocker blocked generativelanguage.googleapis.com, or DNS/TLS failed.',
        nextStep: 'Check your internet connection, try disabling content blockers for localhost, and click Retry.'
      });
    }

    const latencyMs = Math.round(performance.now() - callStart);

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      let apiStatus = '';
      let rawErrorBody = '';
      try {
        const errJson = await res.json();
        rawErrorBody = JSON.stringify(errJson);
        if (errJson && errJson.error) {
          if (errJson.error.message) detail = errJson.error.message;
          if (errJson.error.status) apiStatus = errJson.error.status;
        }
      } catch (_) {}
      const info = classifyHttpError(res.status, apiStatus, detail, model);
      const err = makeDiagnosticError(detail, {
        category: info.category,
        lesson: info.lesson,
        nextStep: info.nextStep,
        model,
        httpStatus: res.status,
        apiStatus,
        latencyMs,
        usedThinkingConfig: useThinkingBudget,
        responseSnippet: rawErrorBody ? rawErrorBody.slice(0, 280) : ''
      });
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const candidate = (data && data.candidates && data.candidates[0]) || {};
    const finishReason = candidate.finishReason || '';
    const usage = data && data.usageMetadata ? data.usageMetadata : null;
    const blockReason = data && data.promptFeedback && data.promptFeedback.blockReason ? data.promptFeedback.blockReason : '';
    const parts = (candidate.content && candidate.content.parts) || [];
    const textPart = parts.find((p) => typeof p.text === 'string' && p.text.trim().length > 0);

    return {
      rawText: textPart ? textPart.text : '',
      meta: {
        model,
        httpStatus: res.status,
        latencyMs,
        usedThinkingConfig: useThinkingBudget,
        finishReason: finishReason || (blockReason ? `BLOCKED: ${blockReason}` : ''),
        usage
      }
    };
  }

  async function analyzeWithGemini(text, templateOverride) {
    const { apiKey, model } = getConfig();
    if (!apiKey) {
      throw makeDiagnosticError('No Gemini API key configured.', {
        category: 'Missing API Key',
        model,
        lesson: 'This app runs entirely in your browser with no backend server, so it needs your own Gemini API key to authenticate directly with Google’s endpoint. Without a key, the app intentionally leaves your text unstyled instead of pretending an AI designed it.',
        nextStep: 'Open API Settings in the top bar, paste your Gemini API key, and click Save & Analyze.'
      });
    }
    if (!text || !text.trim()) {
      throw makeDiagnosticError('Add some text before analyzing.', {
        category: 'Empty Input Passage',
        model,
        lesson: 'The prompt needs source text to interpret, segment, and design around.',
        nextStep: 'Open the right « Edit Text panel to write, paste, or load a sample passage.'
      });
    }

    const { Interpreter, Blend } = window.Illuminate;
    const prompt = buildPrompt(text, templateOverride);
    const inputWords = text.trim().split(/\s+/).filter(Boolean).length;
    const inputChars = text.length;
    const promptChars = prompt.length;

    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      let usedThinkingConfig = true;
      let callMeta = { model, attempt, inputWords, inputChars, promptChars };
      try {
        let callRes;
        try {
          callRes = await callEndpoint(apiKey, model, prompt, true);
        } catch (err) {
          if (err && err.status === 400 && /thinking/i.test(err.message || '')) {
            usedThinkingConfig = false;
            callRes = await callEndpoint(apiKey, model, prompt, false);
          } else {
            throw err;
          }
        }

        callMeta = Object.assign({}, callMeta, callRes.meta, { usedThinkingConfig });
        const parsed = extractJsonObject(callRes.rawText, callMeta);
        const weights = Blend.normalizeWeights(parsed.weights || {});

        const rawBD = parsed.borderDesign || {};
        const sanitizeSvg = window.Illuminate.Ornaments && typeof window.Illuminate.Ornaments.sanitizeSvgMarkup === 'function'
          ? window.Illuminate.Ornaments.sanitizeSvgMarkup
          : (s) => s;
        const rawTopicIcons = Array.isArray(rawBD.topicIcons) ? rawBD.topicIcons : [];
        const topicIcons = rawTopicIcons
          .filter((item) => item && typeof item.svg === 'string' && item.svg.trim().length > 0)
          .map((item) => ({
            name: typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 32) : 'motif',
            svg: sanitizeSvg(item.svg)
          }))
          .filter((item) => item.svg.length > 0)
          .slice(0, 5);
        const borderDesign = {
          motif: sanitizeEnum(rawBD.motif, ['botanical', 'celestial', 'geometric', 'heraldic', 'nautical', 'archival'], 'botanical'),
          rhythm: sanitizeEnum(rawBD.rhythm, ['flowing', 'tight', 'sparse', 'ornate'], 'flowing'),
          strokeWeight: sanitizeEnum(rawBD.strokeWeight, ['delicate', 'medium', 'bold'], 'medium'),
          secondaryMotif: sanitizeEnum(rawBD.secondaryMotif, ['stars', 'buds', 'diamonds', 'pearls', 'spirals', 'none'], 'pearls'),
          outerFrame: sanitizeEnum(rawBD.outerFrame, ['single', 'double', 'dashed', 'scalloped'], 'double'),
          accentBeads: rawBD.accentBeads !== false,
          topicIcons,
          topics: topicIcons.map((t) => t.name)
        };

        const blend = {
          source: 'gemini',
          model,
          weights,
          cornerStyle: sanitizeEnum(parsed.cornerStyle, ['floral', 'heraldic', 'knotwork', 'deco_fan', 'minimal_tick'], 'floral'),
          edgeStyle: sanitizeEnum(parsed.edgeStyle, ['vines', 'ivy_berries', 'braid'], 'vines'),
          dropCapStyle: sanitizeEnum(parsed.dropCapStyle, ['floral', 'heraldic', 'knotwork', 'deco_fan', 'minimal_tick'], 'floral'),
          typography: sanitizeEnum(parsed.typography, ['humanist', 'blackletter', 'insular', 'deco', 'minimal'], 'humanist'),
          ruleStyle: sanitizeEnum(parsed.ruleStyle, ['double_gilded', 'rubricated', 'beaded', 'stepped_deco', 'hairline'], 'double_gilded'),
          borderDesign,
          agePatina: Blend.clamp01(parsed.agePatina ?? 0.45),
          ornamentDensity: Math.max(0.2, Blend.clamp01(parsed.ornamentDensity ?? 0.6)),
          signals: {
            emotion: Blend.clamp01(parsed.signals && parsed.signals.emotion !== undefined ? parsed.signals.emotion : 0.5),
            logic: Blend.clamp01(parsed.signals && parsed.signals.logic !== undefined ? parsed.signals.logic : 0.5),
            oldFashioned: Blend.clamp01(parsed.signals && parsed.signals.oldFashioned !== undefined ? parsed.signals.oldFashioned : 0.4),
            spellingIrregularity: Blend.clamp01(parsed.signals && parsed.signals.spellingIrregularity !== undefined ? parsed.signals.spellingIrregularity : 0.1)
          }
        };

        let plan;
        try {
          plan = Interpreter.normalizePlan(
            {
              source: 'gemini',
              model,
              composition: parsed.composition,
              segments: parsed.segments
            },
            text
          );
        } catch (planErr) {
          throw makeDiagnosticError(planErr.message, Object.assign({
            category: 'Text-Integrity / Layout Validation Failure',
            lesson: 'The model returned valid JSON, but its layout segments either omitted, rewrote, or failed to match your original source text verbatim. This app protects authorship by refusing to render altered prose—an essential safeguard in editorial AI tools.',
            nextStep: 'Click Retry (models are stochastic and often succeed on the next draw), or try a slightly shorter passage.',
            segmentCountReturned: Array.isArray(parsed.segments) ? parsed.segments.length : 0,
            responseSnippet: callRes.rawText.slice(0, 280)
          }, callMeta));
        }

        return { blend, plan };
      } catch (err) {
        if (!err.diagnostic) {
          err = makeDiagnosticError(err.message || String(err), callMeta);
        } else {
          err.diagnostic = Object.assign({ attempt, inputWords, inputChars, promptChars }, err.diagnostic);
        }
        lastErr = err;
        // Retry once automatically on malformed JSON, empty output, or text-integrity mismatch
        if (attempt === 1 && /altered source text|JSON|Empty response|layout segments/i.test((err && err.message) || '')) {
          continue;
        }
        throw err;
      }
    }
    throw lastErr || makeDiagnosticError('Gemini analysis failed.', { model, inputWords, inputChars, promptChars });
  }

  window.Illuminate.Gemini = {
    DEFAULT_MODEL,
    getConfig,
    saveConfig,
    buildPrompt,
    analyzeWithGemini
  };
})();
