import React from 'react';
import { displayTitle } from '../gameLogic';

const AnimeCard = ({ anime, showScore, outcome }) => {
  return (
    <figure className={`anime-card ${outcome || ''}`}>
      <img src={anime.images.jpg.image_url} alt={`Poster for ${displayTitle(anime)}`} />
      <figcaption>
        <h3 title={displayTitle(anime)}>{displayTitle(anime)}</h3>
        <div className={`score ${showScore ? 'shown' : ''}`}>
          ★ {showScore ? anime.score.toFixed(2) : '?'}
        </div>
      </figcaption>
    </figure>
  );
};

export default AnimeCard;
