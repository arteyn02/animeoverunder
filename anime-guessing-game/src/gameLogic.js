// Pure helpers for the game. Kept free of React so they are easy to test.

export const PAGE_SIZE = 50; // anime per API page (see api/jikan.js)
export const ALLOWED_TYPES = ['TV', 'Movie', 'ONA'];

export const DIFFICULTIES = {
  easy: { label: 'Easy', description: 'Top 500 most popular', maxPopularity: 500 },
  normal: { label: 'Normal', description: 'Top 2,000 most popular', maxPopularity: 2000 },
  hard: { label: 'Hard', description: 'Top 5,000 most popular', maxPopularity: 5000 },
};

export const DEFAULT_DIFFICULTY = 'normal';

export function isEligible(anime, maxPopularity) {
  return Boolean(
    anime &&
      anime.score != null &&
      anime.popularity != null &&
      anime.popularity <= maxPopularity &&
      ALLOWED_TYPES.includes(anime.type) &&
      anime.images?.jpg?.image_url
  );
}

export function pageCount(maxPopularity) {
  return Math.ceil(maxPopularity / PAGE_SIZE);
}

// Pick a random page in 1..totalPages that is not in `usedPages`, or null if
// every page has been fetched already.
export function pickUnusedPage(totalPages, usedPages, random = Math.random) {
  const remaining = totalPages - usedPages.size;
  if (remaining <= 0) return null;
  let skip = Math.floor(random() * remaining);
  for (let page = 1; page <= totalPages; page++) {
    if (usedPages.has(page)) continue;
    if (skip === 0) return page;
    skip -= 1;
  }
  return null;
}

export function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Ties never come up because the game avoids drawing an anime with the same
// score as the one on screen, but equal scores are counted as wrong to be safe.
export function isCorrectGuess(guess, currentScore, challengerScore) {
  if (guess === 'higher') return challengerScore > currentScore;
  if (guess === 'lower') return challengerScore < currentScore;
  return false;
}

export function displayTitle(anime) {
  return anime.title_english || anime.title;
}
