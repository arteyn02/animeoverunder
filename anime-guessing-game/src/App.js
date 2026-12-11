import React, { useCallback, useEffect, useRef, useState } from 'react';
import AnimeCard from './Components/AnimeCard';
import EndScreen from './Components/EndScreen';
import ErrorScreen from './Components/ErrorScreen';
import Home from './Components/Home';
import LoadingScreen from './Components/LoadingScreen';
import ResultModal from './Components/ResultModal';
import ScoreDisplay from './Components/ScoreDisplay';
import { fetchPopularPage } from './api/jikan';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  displayTitle,
  isCorrectGuess,
  isEligible,
  pageCount,
  pickUnusedPage,
  shuffle,
} from './gameLogic';
import { loadBests, saveBests } from './storage';
import './App.css';

const REVEAL_MS = 2000; // how long the result is shown before the next round
const TARGET_POOL = 12; // refill the pool until it holds at least this many
const LOW_WATER = 4; // start a background refill when the pool drops below this

const preloadImage = (anime) => {
  if (anime) new Image().src = anime.images.jpg.image_url;
};

const App = () => {
  // phase: home | loading | playing | revealed | gameover | error
  const [phase, setPhase] = useState('home');
  const [difficulty, setDifficulty] = useState(DEFAULT_DIFFICULTY);
  const [left, setLeft] = useState(null); // rating shown
  const [right, setRight] = useState(null); // rating hidden until guessed
  const [score, setScore] = useState(0);
  const [result, setResult] = useState(null);
  const [bests, setBests] = useState(loadBests);
  const [newBest, setNewBest] = useState(false);
  const [error, setError] = useState('');

  const poolRef = useRef([]); // anime waiting to be used
  const seenRef = useRef(new Set()); // mal_ids already pooled this game
  const pagesRef = useRef(new Set()); // API pages already fetched this game
  const refillingRef = useRef(null); // { runId, task } of the in-flight refill, if any
  const maxPopularityRef = useRef(DIFFICULTIES[DEFAULT_DIFFICULTY].maxPopularity);
  const timerRef = useRef(null);
  const runRef = useRef(0); // bumps on new game/home so stale async work is ignored

  // Fetch unused pages of popular anime until the pool is big enough.
  // A refill started for an earlier game stops and drops its results.
  const refillPool = useCallback(() => {
    const runId = runRef.current;
    if (refillingRef.current && refillingRef.current.runId === runId) {
      return refillingRef.current.task;
    }

    const entry = { runId };
    entry.task = (async () => {
      try {
        const maxPopularity = maxPopularityRef.current;
        const totalPages = pageCount(maxPopularity);
        let attempts = 0;
        while (poolRef.current.length < TARGET_POOL && attempts < 8) {
          const page = pickUnusedPage(totalPages, pagesRef.current);
          if (page == null) break;
          attempts += 1;
          const items = await fetchPopularPage(page);
          if (runRef.current !== runId) return;
          pagesRef.current.add(page);
          const fresh = items.filter(
            (anime) => isEligible(anime, maxPopularity) && !seenRef.current.has(anime.mal_id)
          );
          fresh.forEach((anime) => seenRef.current.add(anime.mal_id));
          poolRef.current = shuffle([...poolRef.current, ...fresh]);
        }
      } finally {
        if (refillingRef.current === entry) refillingRef.current = null;
      }
    })();

    refillingRef.current = entry;
    return entry.task;
  }, []);

  // Take the next anime from the pool, skipping any with the same score as
  // `avoidScore` so a round can never end in a tie.
  const nextAnime = useCallback(
    async (avoidScore) => {
      const runId = runRef.current;
      const allPagesUsed = () =>
        pagesRef.current.size >= pageCount(maxPopularityRef.current);
      const take = () => {
        const index = poolRef.current.findIndex((anime) => anime.score !== avoidScore);
        return index === -1 ? null : poolRef.current.splice(index, 1)[0];
      };

      let anime = take();
      while (!anime && !allPagesUsed()) {
        await refillPool();
        if (runRef.current !== runId) throw new Error('Game was restarted.');
        anime = take();
      }
      if (!anime) {
        throw new Error("You've gone through every anime on this difficulty! Try a harder one.");
      }

      if (poolRef.current.length < LOW_WATER) {
        refillPool().catch(() => {}); // top up quietly in the background
      }
      preloadImage(poolRef.current[0]);
      return anime;
    },
    [refillPool]
  );

  const startGame = useCallback(async () => {
    clearTimeout(timerRef.current);
    const runId = ++runRef.current;

    setError('');
    setResult(null);
    setScore(0);
    setNewBest(false);
    setPhase('loading');

    maxPopularityRef.current = DIFFICULTIES[difficulty].maxPopularity;
    poolRef.current = [];
    seenRef.current = new Set();
    pagesRef.current = new Set();
    refillingRef.current = null; // never reuse a refill from the previous game

    try {
      const first = await nextAnime();
      const second = await nextAnime(first.score);
      if (runRef.current !== runId) return;
      setLeft(first);
      setRight(second);
      setPhase('playing');
    } catch (err) {
      if (runRef.current !== runId) return;
      setError(err.message);
      setPhase('error');
    }
  }, [difficulty, nextAnime]);

  const goHome = useCallback(() => {
    clearTimeout(timerRef.current);
    runRef.current += 1;
    setPhase('home');
  }, []);

  const finishGame = useCallback(
    (finalScore) => {
      const previousBest = bests[difficulty] || 0;
      if (finalScore > previousBest) {
        const updated = { ...bests, [difficulty]: finalScore };
        setBests(updated);
        saveBests(updated);
        setNewBest(true);
      }
      setPhase('gameover');
    },
    [bests, difficulty]
  );

  const handleGuess = useCallback(
    (guess) => {
      if (phase !== 'playing' || !left || !right) return; // blocks double clicks

      const correct = isCorrectGuess(guess, left.score, right.score);
      const runId = runRef.current;
      setResult(correct ? 'correct' : 'wrong');
      setPhase('revealed');
      if (correct) setScore((previous) => previous + 1);

      timerRef.current = setTimeout(async () => {
        if (!correct) {
          finishGame(score);
          return;
        }
        try {
          const next = await nextAnime(right.score);
          if (runRef.current !== runId) return;
          setLeft(right);
          setRight(next);
          setResult(null);
          setPhase('playing');
        } catch (err) {
          if (runRef.current !== runId) return;
          setError(err.message);
          setPhase('error');
        }
      }, REVEAL_MS);
    },
    [phase, left, right, score, nextAnime, finishGame]
  );

  // Keyboard: ArrowUp = higher, ArrowDown = lower.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (phase !== 'playing') return;
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        handleGuess('higher');
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        handleGuess('lower');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleGuess]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const revealed = phase === 'revealed';
  let content;

  if (phase === 'home') {
    content = (
      <Home
        difficulty={difficulty}
        onDifficultyChange={setDifficulty}
        bests={bests}
        onPlay={startGame}
      />
    );
  } else if (phase === 'loading') {
    content = <LoadingScreen />;
  } else if (phase === 'error') {
    content = <ErrorScreen message={error} onRetry={startGame} onHome={goHome} />;
  } else if (phase === 'gameover') {
    content = (
      <EndScreen
        score={score}
        best={bests[difficulty] || 0}
        isNewBest={newBest}
        onRestart={startGame}
        onHome={goHome}
      />
    );
  } else {
    content = (
      <>
        <h1 className="title">Anime Higher or Lower</h1>
        <ScoreDisplay score={score} best={bests[difficulty] || 0} />
        <p className="prompt">
          Is <strong>{displayTitle(right)}</strong> rated higher or lower than{' '}
          <strong>{displayTitle(left)}</strong> on MyAnimeList?
        </p>

        <div className="anime-container">
          <AnimeCard anime={left} showScore />
          <div className="vs" aria-hidden="true">VS</div>
          <AnimeCard
            anime={right}
            showScore={revealed}
            outcome={revealed ? result : null}
          />
        </div>

        <div className="result-slot" role="status" aria-live="polite">
          {revealed && <ResultModal result={result} />}
        </div>

        <div className="controls">
          <button
            className="btn"
            onClick={() => handleGuess('higher')}
            disabled={phase !== 'playing'}
          >
            ▲ Higher
          </button>
          <button
            className="btn"
            onClick={() => handleGuess('lower')}
            disabled={phase !== 'playing'}
          >
            ▼ Lower
          </button>
        </div>
        <p className="hint">Tip: use the ↑ and ↓ arrow keys.</p>
      </>
    );
  }

  return (
    <div className="App">
      <main className={`main ${phase === 'playing' || revealed ? 'in-game' : ''}`}>{content}</main>
    </div>
  );
};

export default App;
