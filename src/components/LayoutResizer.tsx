import { useCallback, useEffect, useState } from 'react';

/**
 * Draggable divider between the script sheet and the audio deck (desktop).
 * It only sets the --deck-h CSS variable used by the grid in index.css, so
 * it never touches App's React tree. Drag, arrow keys (24 px steps) and
 * double-click (reset to content height) all work; the height is persisted.
 */

const STORAGE_KEY = 'dialoq_deck_height_v1';
const MIN_DECK_PX = 160;
const MIN_SHEET_PX = 220;
const KEY_STEP_PX = 24;
const DESKTOP_QUERY = '(min-width: 1024px)';

interface Parts {
  main: HTMLElement;
  deck: HTMLElement;
}

function getParts(): Parts | null {
  const main = document.querySelector<HTMLElement>('.room-shell > main');
  const deck = main?.children[1];
  return main && deck instanceof HTMLElement ? { main, deck } : null;
}

function clampDeck(height: number, mainHeight: number): number {
  const max = Math.max(MIN_DECK_PX, mainHeight - MIN_SHEET_PX);
  return Math.round(Math.min(Math.max(height, MIN_DECK_PX), max));
}

function readStored(): number | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeStored(height: number | null): void {
  try {
    if (height === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, String(height));
  } catch {
    // Ignore storage errors
  }
}

interface HandleRect {
  left: number;
  top: number;
  width: number;
}

export function LayoutResizer() {
  const [rect, setRect] = useState<HandleRect | null>(null);
  const [dragging, setDragging] = useState(false);

  const measure = useCallback(() => {
    const parts = getParts();
    if (!parts || !window.matchMedia(DESKTOP_QUERY).matches) {
      setRect(null);
      return;
    }
    const deck = parts.deck.getBoundingClientRect();
    setRect({ left: deck.left, top: deck.top, width: deck.width });
  }, []);

  const applyHeight = useCallback(
    (height: number | null) => {
      const root = document.documentElement;
      if (height === null) {
        root.style.removeProperty('--deck-h');
      } else {
        root.style.setProperty('--deck-h', `${height}px`);
      }
      writeStored(height);
      window.requestAnimationFrame(measure);
    },
    [measure]
  );

  useEffect(() => {
    const parts = getParts();
    const stored = readStored();
    if (parts && stored !== null) {
      const mainHeight = parts.main.getBoundingClientRect().height;
      document.documentElement.style.setProperty(
        '--deck-h',
        `${clampDeck(stored, mainHeight)}px`
      );
    }
    measure();

    const observer = new ResizeObserver(measure);
    if (parts) {
      observer.observe(parts.main);
      observer.observe(parts.deck);
    }
    const media = window.matchMedia(DESKTOP_QUERY);
    window.addEventListener('resize', measure);
    media.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      media.removeEventListener('change', measure);
    };
  }, [measure]);

  const moveTo = (clientY: number) => {
    const parts = getParts();
    if (!parts) return;
    const main = parts.main.getBoundingClientRect();
    applyHeight(clampDeck(main.bottom - clientY, main.height));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const parts = getParts();
    if (!parts) return;
    const direction =
      event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (direction === 0) return;
    event.preventDefault();
    const main = parts.main.getBoundingClientRect();
    const current = parts.deck.getBoundingClientRect().height;
    applyHeight(clampDeck(current + direction * KEY_STEP_PX, main.height));
  };

  if (!rect) return null;

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize audio deck (arrow up and down, double-click to reset)"
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
        moveTo(event.clientY);
      }}
      onPointerMove={(event) => {
        if (dragging) moveTo(event.clientY);
      }}
      onPointerUp={(event) => {
        event.currentTarget.releasePointerCapture(event.pointerId);
        setDragging(false);
      }}
      onPointerCancel={() => setDragging(false)}
      onDoubleClick={() => applyHeight(null)}
      onKeyDown={handleKeyDown}
      style={{
        position: 'fixed',
        left: rect.left,
        top: rect.top - 5,
        width: rect.width,
        height: 10,
        zIndex: 30,
        cursor: 'row-resize',
        touchAction: 'none',
      }}
      className="group flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
    >
      <div
        className={`h-0.5 w-full transition-colors ${
          dragging ? 'bg-room-300' : 'bg-room-700 group-hover:bg-room-400'
        }`}
      />
    </div>
  );
}
