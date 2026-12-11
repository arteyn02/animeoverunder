// Best scores are kept in localStorage, one per difficulty.
// Every access is wrapped because storage can be blocked (private mode, etc).

const KEY = 'anime-higher-lower:best-scores';

export function loadBests() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (error) {
    return {};
  }
}

export function saveBests(bests) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(bests));
  } catch (error) {
    // Ignore: the game still works, the best score just won't persist.
  }
}
