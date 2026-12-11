import React from 'react';
import { DIFFICULTIES } from '../gameLogic';

const Home = ({ difficulty, onDifficultyChange, bests, onPlay }) => {
  return (
    <div className="panel homepage">
      <h1>Anime Higher or Lower</h1>
      <p>
        Two anime, one rating hidden. Is the second one rated higher or lower on
        MyAnimeList? Keep guessing right to build a streak.
      </p>

      <div className="difficulty" role="group" aria-label="Difficulty">
        {Object.entries(DIFFICULTIES).map(([key, { label, description }]) => (
          <button
            key={key}
            className={`difficulty-option ${key === difficulty ? 'selected' : ''}`}
            aria-pressed={key === difficulty}
            onClick={() => onDifficultyChange(key)}
          >
            <strong>{label}</strong>
            <span>{description}</span>
          </button>
        ))}
      </div>

      <p className="best-line">Best on {DIFFICULTIES[difficulty].label}: {bests[difficulty] || 0}</p>
      <button className="btn big" onClick={onPlay}>Play</button>
    </div>
  );
};

export default Home;
