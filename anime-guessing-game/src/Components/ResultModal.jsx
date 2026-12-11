import React from 'react';

const ResultModal = ({ result }) => {
  if (!result) return null;

  return (
    <div className={`result-modal ${result}`}>
      {result === 'correct' ? 'Correct! +1' : 'Wrong!'}
    </div>
  );
};

export default ResultModal;
