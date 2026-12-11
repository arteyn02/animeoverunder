import React from 'react';

const EndScreen = ({ score, best, isNewBest, onRestart, onHome }) => {
  return (
    <div className="panel end-screen">
      <h2>Game Over</h2>
      <p className="big-score">{score}</p>
      <p>{score === 1 ? 'correct guess' : 'correct guesses in a row'}</p>
      {isNewBest ? (
        <p className="new-best">🎉 New best score!</p>
      ) : (
        <p>Best: {best}</p>
      )}
      <div className="panel-actions">
        <button className="btn" onClick={onRestart}>Play Again</button>
        <button className="btn secondary" onClick={onHome}>Change difficulty</button>
      </div>
    </div>
  );
};

export default EndScreen;
