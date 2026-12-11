// Background video for the landing page hero: a short, muted, looping clip
// of clean water being poured. The files live in public/videos/ so Vite
// serves them as they are (no import needed).
//
// - A poster image shows while the video loads.
// - Visitors who ask their device to reduce motion, or who turned on data
//   saver, get the still image only (no video download).
// - If the files are missing, nothing renders and the blue gradient behind
//   the hero stays, so the page never breaks.
import { useState } from 'react';

const VIDEO_SRC = '/videos/hero-water.mp4';
const POSTER_SRC = '/videos/hero-water.jpg';

function prefersStillImage() {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection?.saveData;
  return Boolean(reduceMotion || saveData);
}

export default function HeroVideo() {
  const [stillOnly] = useState(prefersStillImage);
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <div className="hero-media" aria-hidden="true">
      {stillOnly ? (
        <img src={POSTER_SRC} alt="" onError={() => setFailed(true)} />
      ) : (
        <video autoPlay muted loop playsInline preload="auto" poster={POSTER_SRC}>
          <source src={VIDEO_SRC} type="video/mp4" onError={() => setFailed(true)} />
        </video>
      )}
      <div className="hero-media-tint" />
      <div className="hero-media-overlay" />
    </div>
  );
}
