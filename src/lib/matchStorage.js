const STORAGE_KEY = 'chess-pc-saved-matches';
const MAX_MATCHES = 20;

function readFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeToStorage(matches) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(matches.slice(0, MAX_MATCHES)));
  } catch {
    // Storage full or unavailable — silently ignore
  }
}

export function loadSavedMatches() {
  return readFromStorage();
}

export function upsertSavedMatch(current, match) {
  const filtered = current.filter((m) => m.id !== match.id);
  const next = [match, ...filtered].slice(0, MAX_MATCHES);
  writeToStorage(next);
  return next;
}

export function removeSavedMatch(current, matchId) {
  const next = current.filter((m) => m.id !== matchId);
  writeToStorage(next);
  return next;
}

export function attachMatchAnalysis(current, matchId, analysis) {
  const next = current.map((m) => (m.id === matchId ? { ...m, analysis } : m));
  writeToStorage(next);
  return next;
}
