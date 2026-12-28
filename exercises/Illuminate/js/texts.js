window.Illuminate = window.Illuminate || {};

(function () {
  const STORAGE_KEY_VERSIONS = 'illuminate_text_versions_v1';
  const STORAGE_KEY_ACTIVE = 'illuminate_text_active_id_v1';
  const STORAGE_KEY_ALL_SAMPLES_SEEDED = 'illuminate_text_all_samples_seeded_v1';

  function makeId() {
    return 'tv-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function buildSampleEntries() {
    const samples = window.Illuminate.SAMPLES || [];
    if (!samples.length) {
      return [{ id: 'tv-default', name: 'Default Text', text: '', createdAt: new Date().toISOString() }];
    }
    return samples.map((s, idx) => ({
      id: idx === 0 ? 'tv-default' : `tv-sample-${idx}`,
      name: s.name || `Sample ${idx + 1}`,
      text: s.text || '',
      createdAt: new Date().toISOString()
    }));
  }

  function saveVersions(list) {
    localStorage.setItem(STORAGE_KEY_VERSIONS, JSON.stringify(list));
  }

  function loadVersions() {
    let list = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY_VERSIONS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          list = parsed.filter((v) => v && typeof v.id === 'string' && typeof v.text === 'string');
        }
      }
    } catch (_) {}

    if (!list || !list.length) {
      const seed = buildSampleEntries();
      saveVersions(seed);
      localStorage.setItem(STORAGE_KEY_ACTIVE, seed[0].id);
      localStorage.setItem(STORAGE_KEY_ALL_SAMPLES_SEEDED, 'true');
      return seed;
    }

    // One-time migration for existing users who only had the first sample seeded
    if (!localStorage.getItem(STORAGE_KEY_ALL_SAMPLES_SEEDED)) {
      const defaults = buildSampleEntries();
      const existingNames = new Set(list.map((v) => v.name.toLowerCase()));
      let changed = false;
      for (const entry of defaults) {
        if (!existingNames.has(entry.name.toLowerCase())) {
          list.push(entry);
          changed = true;
        }
      }
      if (changed) saveVersions(list);
      localStorage.setItem(STORAGE_KEY_ALL_SAMPLES_SEEDED, 'true');
    }

    return list;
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

  function createVersion(name, text) {
    const versions = loadVersions();
    const cleanName = (name || '').trim() || `Draft ${versions.length + 1}`;
    const entry = {
      id: makeId(),
      name: cleanName,
      text: String(text || ''),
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
      if (!item || typeof item.text !== 'string') continue;
      const baseName = String(item.name || 'Imported Text').trim() || 'Imported Text';
      let uniqueName = baseName;
      let suffix = 2;
      while (versions.some((v) => v.name.toLowerCase() === uniqueName.toLowerCase())) {
        uniqueName = `${baseName} (${suffix++})`;
      }
      const entry = {
        id: makeId(),
        name: uniqueName,
        text: item.text,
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

  window.Illuminate.Texts = {
    getVersions: loadVersions,
    getActiveId,
    setActiveId,
    getActiveVersion,
    createVersion,
    bulkImport,
    renameVersion,
    deleteVersion
  };
})();
