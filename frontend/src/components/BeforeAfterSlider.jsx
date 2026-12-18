import React, { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Interactive Before/After image comparison slider.
 * Props:
 *   beforeSrc   — URL of the original (before) image
 *   afterSrc    — URL of the AI redesigned (after) image
 *   beforeLabel — label for left side (default "Before")
 *   afterLabel  — label for right side (default "After")
 */
export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Original',
  afterLabel = 'AI Redesign',
}) {
  const [sliderPos, setSliderPos] = useState(50); // percentage 0-100
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef(null);

  const updateSlider = useCallback((clientX) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    setSliderPos((x / rect.width) * 100);
  }, []);

  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    updateSlider(e.clientX);
  }, [isDragging, updateSlider]);

  const handleMouseUp = useCallback(() => setIsDragging(false), []);

  const handleTouchMove = useCallback((e) => {
    updateSlider(e.touches[0].clientX);
  }, [updateSlider]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft')  setSliderPos(p => Math.max(0, p - 2));
    if (e.key === 'ArrowRight') setSliderPos(p => Math.min(100, p + 2));
  };

  const Wrapper = isFullscreen ? FullscreenWrapper : React.Fragment;
  const wrapperProps = isFullscreen ? { onClose: () => setIsFullscreen(false) } : {};

  return (
    <Wrapper {...wrapperProps}>
      <div
        ref={containerRef}
        className="ba-slider"
        onMouseDown={handleMouseDown}
        onTouchMove={handleTouchMove}
        onTouchStart={(e) => updateSlider(e.touches[0].clientX)}
        style={{ cursor: isDragging ? 'col-resize' : 'ew-resize' }}
        role="slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(sliderPos)}
        aria-label="Before/After comparison slider"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        {/* After image (full width, bottom layer) */}
        <img
          src={afterSrc}
          alt={afterLabel}
          className="ba-slider__img ba-slider__img--after"
          draggable={false}
        />

        {/* Before image (clipped to left side) */}
        <div
          className="ba-slider__clip"
          style={{ width: `${sliderPos}%` }}
        >
          <img
            src={beforeSrc}
            alt={beforeLabel}
            className="ba-slider__img ba-slider__img--before"
            draggable={false}
          />
        </div>

        {/* Divider line + handle */}
        <div
          className="ba-slider__divider"
          style={{ left: `${sliderPos}%` }}
        >
          <div className="ba-slider__handle">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"
                d="M8 9l-3 3 3 3M16 9l3 3-3 3" />
            </svg>
          </div>
        </div>

        {/* Labels */}
        <span className="ba-slider__label ba-slider__label--left">{beforeLabel}</span>
        <span className="ba-slider__label ba-slider__label--right">{afterLabel}</span>

        {/* Fullscreen button */}
        {!isFullscreen && (
          <button
            className="ba-slider__fullscreen-btn"
            onClick={(e) => { e.stopPropagation(); setIsFullscreen(true); }}
            title="View fullscreen"
            aria-label="View fullscreen"
          >
            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
        )}
      </div>
    </Wrapper>
  );
}

function FullscreenWrapper({ children, onClose }) {
  useEffect(() => {
    const handleEsc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="ba-slider__fullscreen-overlay" onClick={onClose}>
      <button className="ba-slider__fullscreen-close" onClick={onClose} aria-label="Close fullscreen">
        <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <div
        className="ba-slider__fullscreen-inner"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '90vw', maxWidth: 1200 }}
      >
        {children}
      </div>
    </div>
  );
}
