import React, { useRef, useEffect, useState } from 'react';

const PLACEHOLDER_CARD = 'https://placehold.co/320x180/E6F4F4/006D6D?text=FisioFit';
const PLACEHOLDER_THUMB = 'https://placehold.co/80x80/E6F4F4/006D6D?text=FF';

function esUrlVideoDirecto(url) {
  if (!url || typeof url !== 'string') return false;
  const limpia = url.split('?')[0].split('#')[0].toLowerCase();
  return limpia.endsWith('.mp4') || limpia.endsWith('.webm') || limpia.endsWith('.mov');
}

/**
 * Renderizador inteligente de medios clínicos (MP4 720p en bucle o GIF/imagen).
 * - En tarjetas y rutinas (`variant="card"` / `"routine"`): reproduce automáticamente en bucle
 *   silencioso SOLO mientras el elemento es visible en el viewport (IntersectionObserver),
 *   evitando saturar decodificadores H.264 del navegador cuando hay decenas de tarjetas.
 * - En miniaturas de selector (`variant="thumb"`): muestra el primer fotograma nítido y anima al pasar el ratón.
 */
function ExerciseMedia({ src, alt = 'Ejercicio', className = '', variant = 'card' }) {
  const videoRef = useRef(null);
  const [srcConFallo, setSrcConFallo] = useState(null);
  const falloCarga = Boolean(src && srcConFallo === src);

  const esVideo = !falloCarga && esUrlVideoDirecto(src);
  const esMiniatura = variant === 'thumb';

  useEffect(() => {
    if (!esVideo || esMiniatura) return undefined;
    const videoEl = videoRef.current;
    if (!videoEl) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            videoEl.play().catch(() => {});
          } else {
            videoEl.pause();
          }
        }
      },
      { rootMargin: '80px', threshold: 0.15 }
    );

    observer.observe(videoEl);
    return () => {
      observer.disconnect();
    };
  }, [esVideo, esMiniatura, src]);

  if (esVideo) {
    return (
      <video
        ref={videoRef}
        src={`${src}#t=0.1`}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={alt}
        className={`${className} es-video-mp4`.trim()}
        onMouseEnter={
          esMiniatura
            ? () => {
                videoRef.current?.play().catch(() => {});
              }
            : undefined
        }
        onMouseLeave={
          esMiniatura
            ? () => {
                if (videoRef.current) {
                  videoRef.current.pause();
                  videoRef.current.currentTime = 0.1;
                }
              }
            : undefined
        }
        onError={() => setSrcConFallo(src)}
      />
    );
  }

  const fallbackUrl = esMiniatura ? PLACEHOLDER_THUMB : PLACEHOLDER_CARD;
  const imgSrc = !src || falloCarga ? fallbackUrl : src;

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      className={className}
      onError={() => {
        if (src && !falloCarga) setSrcConFallo(src);
      }}
    />
  );
}

export default ExerciseMedia;
