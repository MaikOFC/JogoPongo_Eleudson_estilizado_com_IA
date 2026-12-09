import { useEffect, useState } from 'react';

export interface MobileViewportState {
  isMobileLayout: boolean;
  isPortrait: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

function readViewportState(): MobileViewportState {
  if (typeof window === 'undefined') {
    return {
      isMobileLayout: false,
      isPortrait: false,
      viewportWidth: 1280,
      viewportHeight: 720,
    };
  }

  const vw = window.visualViewport?.width ?? window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const hasTouch =
    window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  // Covers phones in both portrait (<768w) and landscape (up to ~1023w with touch or compact <=540h)
  const isMobileLayout = vw < 768 || (vw < 1024 && (hasTouch || vh <= 540));
  const isPortrait = vh > vw;

  return {
    isMobileLayout,
    isPortrait,
    viewportWidth: Math.round(vw),
    viewportHeight: Math.round(vh),
  };
}

export function useMobileViewport(): MobileViewportState {
  const [state, setState] = useState<MobileViewportState>(readViewportState);

  useEffect(() => {
    const sync = () => setState(readViewportState());
    sync();

    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    window.visualViewport?.addEventListener('resize', sync);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      window.visualViewport?.removeEventListener('resize', sync);
    };
  }, []);

  return state;
}
