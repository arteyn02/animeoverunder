import React from 'react';

const ErrorScreen = ({ message, onRetry, onHome }) => {
  return (
    <div className="panel" role="alert">
      <h2>Something went wrong</h2>
      <p>{message || 'Could not load anime. Please try again.'}</p>
      <div className="panel-actions">
        <button className="btn" onClick={onRetry}>Try again</button>
        <button className="btn secondary" onClick={onHome}>Back to menu</button>
      </div>
    </div>
  );
};

export default ErrorScreen;
