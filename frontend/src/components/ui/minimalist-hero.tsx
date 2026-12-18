import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

// Define the props interface for type safety and reusability
interface MinimalistHeroProps {
  logoText: string;
  mainText: string;
  readMoreLink: string;
  imageSrc: string;
  imageAlt: string;
  overlayText: {
    part1: string;
    part2: string;
  };
  className?: string;
}

// The main reusable Hero Section component
export const MinimalistHero = ({
  logoText,
  mainText,
  readMoreLink,
  imageSrc,
  imageAlt,
  overlayText,
  className,
}: MinimalistHeroProps) => {
  return (
    <div
      className={cn(
        'relative flex h-screen w-full flex-col items-center justify-between overflow-hidden bg-white p-8 font-sans md:p-12 transition-all duration-700',
        className
      )}
    >
      {/* Header removed as branding is in global navbar */}

      {/* Main Content Area */}
      <div className="relative grid w-full max-w-7xl flex-grow grid-cols-1 items-center md:grid-cols-3">
        {/* Left Text Content */}
        <div className="z-20 order-2 md:order-1 text-center md:text-left animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-500">
          <p className="mx-auto max-w-sm text-lg md:text-xl font-medium leading-relaxed text-zinc-900 md:mx-0">{mainText}</p>
          <div className="mt-8 flex flex-col items-center gap-4 md:items-start">
            <a
              href="/register"
              className="inline-flex h-12 items-center justify-center rounded-full bg-black px-8 text-sm font-bold tracking-widest text-white transition-all hover:bg-zinc-800 hover:scale-105 active:scale-95 shadow-lg shadow-black/10"
            >
              GET STARTED
            </a>
          </div>
        </div>

        {/* Center Image with Circle */}
        <div className="relative order-1 md:order-2 flex justify-center items-center h-full">
            <div className="absolute z-0 h-[300px] w-[300px] rounded-full bg-yellow-400/90 md:h-[400px] md:w-[400px] lg:h-[500px] lg:w-[500px] animate-in zoom-in-75 duration-1000"></div>
            <img
                src={imageSrc}
                alt={imageAlt}
                className="relative z-10 h-auto w-56 object-cover md:w-64 scale-150 lg:w-72 animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-300"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.onerror = null;
                  target.src = `https://placehold.co/400x600/eab308/ffffff?text=Image+Not+Found`;
                }}
            />
        </div>

        {/* Right Text */}
        <div className="z-20 order-3 flex items-center justify-center text-center md:justify-start animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-700">
          <h1 className="text-7xl font-extrabold text-black md:text-8xl lg:text-9xl">
            {overlayText.part1}
            <br />
            {overlayText.part2}
          </h1>
        </div>
      </div>

      {/* Empty buffer for visual balance */}
      <div className="h-4 md:h-8"></div>
    </div>
  );
};
