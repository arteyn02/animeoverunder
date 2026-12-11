import React from 'react';

const LoadingScreen = () => {
  return (
    <div className="panel loading-screen" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <h2>Loading anime…</h2>
      <p>Fetching ratings from MyAnimeList.</p>
    </div>
  );
};

export default LoadingScreen;
