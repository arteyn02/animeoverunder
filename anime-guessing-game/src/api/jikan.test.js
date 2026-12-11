import { fetchJson, resetThrottle, MIN_GAP_MS } from './jikan';

const response = (status, data = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => null },
  json: async () => data,
});

// Advance fake time in small steps until the promise settles.
const settle = async (promise) => {
  let done = false;
  const tracked = promise.then(
    (value) => { done = true; return value; },
    (error) => { done = true; throw error; }
  );
  for (let i = 0; i < 200 && !done; i++) {
    jest.advanceTimersByTime(100);
    for (let j = 0; j < 5; j++) await Promise.resolve();
  }
  return tracked;
};

beforeEach(() => {
  jest.useFakeTimers();
  resetThrottle();
});

afterEach(() => jest.useRealTimers());

test('retries a 429 and then succeeds', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce(response(429))
    .mockResolvedValueOnce(response(200, { data: ['ok'] }));
  await expect(settle(fetchJson('/x'))).resolves.toEqual({ data: ['ok'] });
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('gives up with a friendly message after repeated 429s', async () => {
  global.fetch = jest.fn().mockResolvedValue(response(429));
  await expect(settle(fetchJson('/x'))).rejects.toThrow(/busy/);
  expect(global.fetch).toHaveBeenCalledTimes(4);
});

test('does not retry a 404', async () => {
  global.fetch = jest.fn().mockResolvedValue(response(404));
  await expect(settle(fetchJson('/x'))).rejects.toThrow(/404/);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('spaces requests at least MIN_GAP_MS apart', async () => {
  const times = [];
  const start = Date.now();
  global.fetch = jest.fn(async () => {
    times.push(Date.now());
    return response(200, {});
  });
  await settle(Promise.all([fetchJson('/a'), fetchJson('/b'), fetchJson('/c')]));
  expect(times).toHaveLength(3);
  // Each request gets its own slot, MIN_GAP_MS after the previous one.
  expect(times[1] - start).toBeGreaterThanOrEqual(MIN_GAP_MS);
  expect(times[2] - start).toBeGreaterThanOrEqual(2 * MIN_GAP_MS);
});

test('fetchPopularPage converts jikan-edge items and ranks them by position', async () => {
  const { fetchPopularPage } = require('./jikan');
  global.fetch = jest.fn().mockResolvedValue(
    response(200, {
      data: [
        { malId: 5, title: 'A', score: 8.1, type: 'TV', imageUrl: 'https://x/a.jpg' },
        { malId: 6, title: 'B', score: null, type: 'Movie', imageUrl: 'https://x/b.jpg' },
      ],
    })
  );
  const items = await settle(fetchPopularPage(3));
  expect(global.fetch.mock.calls[0][0]).toBe(
    'https://jikan.lucashdo.com/v1/top/anime?filter=bypopularity&page=3'
  );
  expect(items[0]).toEqual({
    mal_id: 5,
    title: 'A',
    title_english: null,
    score: 8.1,
    type: 'TV',
    popularity: 101,
    images: { jpg: { image_url: 'https://x/a.jpg' } },
  });
  expect(items[1].popularity).toBe(102);
  expect(items[1].score).toBeNull();
});
