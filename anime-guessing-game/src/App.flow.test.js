import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { MIN_GAP_MS, resetThrottle } from './api/jikan';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Items in the jikan-edge response shape.
const makeAnime = (id, overrides = {}) => ({
  malId: id,
  title: `Anime ${id}`,
  score: 5 + (id % 400) / 100, // distinct scores, so no ties
  type: 'TV',
  imageUrl: `https://example.com/${id}.jpg`,
  ...overrides,
});

// Every page holds 25 different anime so refills always find fresh ones.
const pageFromUrl = (url) => Number(new URL(url).searchParams.get('page'));
const makePage = (page) => Array.from({ length: 25 }, (_, i) => makeAnime(page * 100 + i));
const ok = (data) => ({ ok: true, status: 200, json: async () => ({ data }) });

let container;
let root;

beforeEach(() => {
  jest.useFakeTimers();
  resetThrottle();
  window.localStorage.clear();
  global.fetch = jest.fn(async (url) => ok(makePage(pageFromUrl(url))));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
});

// Let pending promises settle, moving the clock just enough for throttled requests.
const flush = async (rounds = 6) => {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      jest.advanceTimersByTime(MIN_GAP_MS);
      for (let j = 0; j < 5; j++) await Promise.resolve();
    });
  }
};
const button = (text) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const cardTitles = () => [...container.querySelectorAll('.anime-card h3')].map((h) => h.textContent);
const leftScore = () => Number(container.querySelector('.anime-card .score').textContent.replace(/[^\d.]/g, ''));

test('plays a full game: guess, reveal, game over, best score saved, restart', async () => {
  await act(async () => root.render(<App />));
  expect(container.textContent).toContain('Play');

  await act(async () => button('Play').click());
  await flush();
  expect(container.querySelectorAll('.anime-card')).toHaveLength(2);
  expect(container.querySelectorAll('.anime-card .score')[1].textContent).toContain('?');

  // Double click must only register one guess.
  await act(async () => { button('Higher').click(); button('Lower').click(); });
  expect(container.querySelectorAll('.result-modal')).toHaveLength(1);
  expect(button('Higher').disabled).toBe(true);
  expect(container.querySelectorAll('.score.shown')).toHaveLength(2);

  for (let i = 0; i < 60 && !container.querySelector('.end-screen'); i++) {
    await act(async () => { jest.advanceTimersByTime(2100); });
    await flush(2);
    if (!container.querySelector('.end-screen')) {
      await act(async () => button('Higher').click());
    }
  }
  expect(container.querySelector('.end-screen')).not.toBeNull();

  const saved = JSON.parse(window.localStorage.getItem('anime-higher-lower:best-scores')) || {};
  const finalScore = Number(container.querySelector('.big-score').textContent);
  expect(saved.normal || 0).toBe(finalScore);

  await act(async () => button('Play Again').click());
  await flush();
  expect(container.querySelectorAll('.anime-card')).toHaveLength(2);
  expect(container.textContent).toContain('Score: 0');
});

test('a refill left over from the previous game does not leak into the new one', async () => {
  // Game 1: the first page has only two usable anime, the rest are empty, so the
  // pool runs dry and a background refill starts. That refill and the first
  // request of game 2 are held until the test releases them.
  const held = [];
  let call = 0;
  global.fetch = jest.fn((url) => {
    call += 1;
    if (call === 1) return Promise.resolve(ok([makeAnime(1, { score: 7 }), makeAnime(2, { score: 8 })]));
    if (call <= 8) return Promise.resolve(ok([]));
    return new Promise((resolve) => held.push(resolve));
  });

  await act(async () => root.render(<App />));
  await act(async () => button('Play').click());
  await flush(12);
  expect(cardTitles()).toHaveLength(2);

  // Make a guess that is certainly wrong.
  await act(async () => button(leftScore() === 7 ? 'Lower' : 'Higher').click());
  await act(async () => { jest.advanceTimersByTime(2100); });
  await flush(2);
  expect(container.querySelector('.end-screen')).not.toBeNull();
  expect(held).toHaveLength(1); // game 1's background refill is still waiting

  await act(async () => button('Play Again').click());
  await flush(2);
  expect(held).toHaveLength(2); // game 2 made its own request

  const page = (prefix) =>
    Array.from({ length: 25 }, (_, i) => makeAnime(prefix * 1000 + i, { title: `${prefix === 1 ? 'OLD' : 'NEW'} ${i}` }));
  await act(async () => held[0](ok(page(1))));
  await act(async () => held[1](ok(page(2))));
  await flush();

  expect(cardTitles()).toHaveLength(2);
  cardTitles().forEach((title) => expect(title).toMatch(/^NEW/));
});

test('shows an error screen when the API keeps failing', async () => {
  global.fetch = jest.fn(async () => ({ ok: false, status: 500, headers: { get: () => null } }));
  await act(async () => root.render(<App />));
  await act(async () => button('Play').click());
  for (let i = 0; i < 6; i++) {
    await act(async () => { jest.advanceTimersByTime(10000); });
    await flush(1);
  }
  expect(container.querySelector('[role="alert"]')).not.toBeNull();
  expect(button('Try again')).toBeDefined();
});
