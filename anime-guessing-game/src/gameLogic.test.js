import {
  DIFFICULTIES,
  displayTitle,
  isCorrectGuess,
  isEligible,
  pageCount,
  pickUnusedPage,
  shuffle,
} from './gameLogic';

const make = (overrides = {}) => ({
  mal_id: 1,
  title: 'Title',
  score: 8,
  popularity: 100,
  type: 'TV',
  images: { jpg: { image_url: 'https://example.com/a.jpg' } },
  ...overrides,
});

test('isCorrectGuess handles higher, lower and ties', () => {
  expect(isCorrectGuess('higher', 7, 8)).toBe(true);
  expect(isCorrectGuess('higher', 8, 7)).toBe(false);
  expect(isCorrectGuess('lower', 8, 7)).toBe(true);
  expect(isCorrectGuess('lower', 7, 8)).toBe(false);
  expect(isCorrectGuess('higher', 8, 8)).toBe(false);
  expect(isCorrectGuess('lower', 8, 8)).toBe(false);
});

test('isEligible filters by score, popularity, type and image', () => {
  expect(isEligible(make(), 500)).toBe(true);
  expect(isEligible(make({ score: null }), 500)).toBe(false);
  expect(isEligible(make({ popularity: 501 }), 500)).toBe(false);
  expect(isEligible(make({ type: 'Music' }), 500)).toBe(false);
  expect(isEligible(make({ images: {} }), 500)).toBe(false);
  expect(isEligible(null, 500)).toBe(false);
});

test('pageCount covers every difficulty', () => {
  expect(pageCount(DIFFICULTIES.easy.maxPopularity)).toBe(10);
  expect(pageCount(DIFFICULTIES.normal.maxPopularity)).toBe(40);
  expect(pageCount(DIFFICULTIES.hard.maxPopularity)).toBe(100);
});

test('shuffle keeps all items and does not mutate the input', () => {
  const input = [1, 2, 3, 4, 5];
  const output = shuffle(input);
  expect(input).toEqual([1, 2, 3, 4, 5]);
  expect([...output].sort()).toEqual([1, 2, 3, 4, 5]);
});

test('displayTitle prefers the English title', () => {
  expect(displayTitle(make({ title_english: 'English' }))).toBe('English');
  expect(displayTitle(make({ title_english: null }))).toBe('Title');
});

test('pickUnusedPage only returns pages not used yet, then null', () => {
  const used = new Set([1, 2, 4]);
  for (let i = 0; i < 20; i++) {
    expect([3, 5]).toContain(pickUnusedPage(5, used));
  }
  expect(pickUnusedPage(5, used, () => 0)).toBe(3);
  expect(pickUnusedPage(5, used, () => 0.99)).toBe(5);
  expect(pickUnusedPage(3, new Set([1, 2, 3]))).toBeNull();
});
