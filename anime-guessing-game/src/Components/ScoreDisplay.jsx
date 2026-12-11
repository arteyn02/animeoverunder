import React from 'react';

const ScoreDisplay = ({ score, best }) => {
  return (
    <div className="score-display">
      <span>Score: <strong>{score}</strong></span>
      <span>Best: <strong>{best}</strong></span>
    </div>
  );
};

export default ScoreDisplay;
