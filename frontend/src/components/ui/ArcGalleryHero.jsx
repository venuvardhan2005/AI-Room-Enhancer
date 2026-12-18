'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '../../lib/utils';

export const ArcGalleryHero = ({
  images,
  startAngle = 20,
  endAngle = 160,
  radiusLg = 480,
  radiusMd = 360,
  radiusSm = 260,
  cardSizeLg = 120,
  cardSizeMd = 100,
  cardSizeSm = 80,
  className = '',
}) => {
  const [dimensions, setDimensions] = useState({
    radius: radiusLg,
    cardSize: cardSizeLg,
  });

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 640) {
        setDimensions({ radius: radiusSm, cardSize: cardSizeSm });
      } else if (width < 1024) {
        setDimensions({ radius: radiusMd, cardSize: cardSizeMd });
      } else {
        setDimensions({ radius: radiusLg, cardSize: cardSizeLg });
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [radiusLg, radiusMd, radiusSm, cardSizeLg, cardSizeMd, cardSizeSm]);

  const count = Math.max(images.length, 2);
  const step = (endAngle - startAngle) / (count - 1);

  return (
    <section className={cn("relative overflow-hidden bg-black text-white py-24 flex flex-col", className)}>
      <div
        className="relative mx-auto"
        style={{
          width: '100%',
          height: dimensions.radius * 1.2,
        }}
      >
        <div className="absolute left-1/2 bottom-0 -translate-x-1/2">
          {images.map((src, i) => {
            const angle = startAngle + step * i;
            const angleRad = (angle * Math.PI) / 180;

            const x = Math.cos(angleRad) * dimensions.radius;
            const y = Math.sin(angleRad) * dimensions.radius;

            return (
              <div
                key={i}
                className="absolute opacity-0"
                style={{
                  width: dimensions.cardSize,
                  height: dimensions.cardSize,
                  left: `calc(50% + ${x}px)`,
                  bottom: `${y}px`,
                  transform: `translate(-50%, 50%)`,
                  animation: `fade-in-up 0.8s ease-out ${i * 100}ms forwards`,
                  zIndex: count - i,
                }}
              >
                <div
                  className="rounded-2xl shadow-2xl overflow-hidden ring-1 ring-zinc-800 bg-zinc-900 transition-transform hover:scale-110 duration-500 w-full h-full"
                  style={{ transform: `rotate(${angle / 4}deg)` }}
                >
                  <img
                    src={src}
                    alt={`Memory ${i + 1}`}
                    className="block w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-700"
                    draggable={false}
                    onError={(e) => {
                      e.target.src = `https://placehold.co/400x400/18181b/ffffff?text=Design`;
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 flex-1 flex items-center justify-center px-6 -mt-32 md:-mt-48 lg:-mt-64">
        <div className="text-center max-w-3xl px-6 opacity-0" style={{ animation: 'fade-in 0.8s ease-out 800ms forwards' }}>
          <h2 className="text-4xl sm:text-6xl font-black tracking-tighter text-white uppercase">
            30+ Styles for your space
          </h2>
          <p className="mt-6 text-lg text-zinc-400 max-w-xl mx-auto">
            From Minimalist and Modern to Luxury and Scandinavian. Our AI understands every detail of interior design.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-6">
            <button className="w-full sm:w-auto px-10 py-4 rounded-full bg-white text-black font-bold hover:bg-zinc-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)]">
              Explore All Styles
            </button>
            <button className="w-full sm:w-auto px-10 py-4 rounded-full border border-zinc-800 text-white font-bold hover:bg-zinc-900 transition-all">
              Learn More
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fade-in-up {
          from {
            opacity: 0;
            transform: translate(-50%, 60%);
          }
          to {
            opacity: 1;
            transform: translate(-50%, 50%);
          }
        }
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </section>
  );
};

export default ArcGalleryHero;
