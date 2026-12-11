// Thin wrapper around jikan-edge (https://jikan.lucashdo.com), an unofficial
// MyAnimeList API. The public Jikan API (api.jikan.moe) was shut down on
// 1 Oct 2026; jikan-edge has the same data but its own response shape.
// It allows 30 requests / 10 s and 60 / minute and answers 429 when exceeded,
// so requests are spaced out, time out after a while, and retry with backoff
// on 429, 5xx and network errors.

const JIKAN_API_URL = 'https://jikan.lucashdo.com/v1';
export const TOP_PAGE_SIZE = 50; // fixed by the API: one MyAnimeList page per request
export const MIN_GAP_MS = 400; // at most ~2.5 requests per second
export const TIMEOUT_MS = 10000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Requests take turns: each one waits until MIN_GAP_MS after the previous one started.
let nextSlot = 0;
async function waitForSlot() {
  const now = Date.now();
  const start = Math.max(now, nextSlot);
  nextSlot = start + MIN_GAP_MS;
  if (start > now) await sleep(start - now);
}

// For tests.
export function resetThrottle() {
  nextSlot = 0;
}

async function fetchWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson(path, { retries = 3 } = {}) {
  let delay = 1000;

  for (let attempt = 0; ; attempt++) {
    await waitForSlot();
    let response;

    try {
      response = await fetchWithTimeout(`${JIKAN_API_URL}${path}`);
    } catch (networkError) {
      if (attempt >= retries) {
        throw new Error(
          networkError.name === 'AbortError'
            ? 'The anime API took too long to respond. Please try again.'
            : 'Network error. Check your connection and try again.'
        );
      }
      await sleep(delay);
      delay *= 2;
      continue;
    }

    if (response.ok) {
      return response.json();
    }

    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt >= retries) {
      throw new Error(
        response.status === 429
          ? 'The anime API is busy right now. Please wait a few seconds and try again.'
          : `The anime API returned an error (${response.status}).`
      );
    }

    const retryAfter = Number(response.headers?.get?.('Retry-After'));
    await sleep(retryAfter > 0 ? retryAfter * 1000 : delay);
    delay *= 2;
  }
}

// Convert a jikan-edge item into the Jikan v4 shape the rest of the game uses.
// jikan-edge has no popularity field, but the list is sorted by popularity,
// so an item's place in it is its popularity rank.
export function normalizeTopItem(item, rank) {
  return {
    mal_id: item.malId,
    title: item.title,
    title_english: item.titleEnglish || null,
    score: item.score ?? null,
    type: item.type,
    popularity: rank,
    images: { jpg: { image_url: item.imageUrl } },
  };
}

// One request returns 50 anime sorted by popularity, which replaces the
// old approach of calling /random/anime repeatedly until one passed the filter.
export async function fetchPopularPage(page) {
  const json = await fetchJson(`/top/anime?filter=bypopularity&page=${page}`);
  const items = Array.isArray(json?.data) ? json.data : [];
  return items.map((item, i) => normalizeTopItem(item, (page - 1) * TOP_PAGE_SIZE + i + 1));
}
