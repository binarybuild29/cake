import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CAKES } from "../content";
import { useReveal } from "../use-reveal";
import Watermark from "./Watermark";

type Props = {
  onSelectCake: (cakeId: string) => void;
};

// How close to the edge (as a fraction of the track's width) the cursor has
// to be before auto-scroll kicks in, and how fast it scrolls at the very
// edge (px per animation frame).
const EDGE_ZONE = 0.22;
const MAX_SPEED = 14;

// Delay before the spotlight switches to a newly hovered card, so sweeping
// the cursor across several cards doesn't flicker between them.
const HOVER_SWITCH_DELAY = 150;

export default function CakeSlider({ onSelectCake }: Props) {
  const trackRef = useRef<HTMLUListElement>(null);
  const sectionRef = useReveal<HTMLDivElement>();
  const [activeIndex, setActiveIndex] = useState(0);
  // The card currently under the cursor, or null when the mouse isn't over
  // any specific card (edge zones, gaps, or outside the row entirely). This
  // — not scroll position — decides which card is spotlighted; no card
  // expands unless the mouse is actually on one.
  const [spotlightIndex, setSpotlightIndex] = useState<number | null>(null);
  const hoverSwitchTimer = useRef<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [showHint, setShowHint] = useState(true);

  const dragState = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  // Edge-hover auto-scroll: tracks the current scroll speed (signed px/frame)
  // driven by cursor proximity to the left/right edge of the track, applied
  // continuously via requestAnimationFrame for a smooth glide.
  const autoScrollSpeed = useRef(0);
  const rafId = useRef<number | null>(null);

  const reduceMotion = useRef(false);
  useEffect(() => {
    reduceMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
  }, []);

  useEffect(() => {
    function tick() {
      const track = trackRef.current;
      if (track && !dragState.current.isDown) {
        if (autoScrollSpeed.current !== 0) {
          // Scroll-snap fights small incremental nudges (it snaps back to
          // the nearest card every frame), so suspend it for the duration
          // of the glide — same class the manual drag path uses to
          // disable it.
          track.classList.add("cd-dragging");
          track.scrollLeft += autoScrollSpeed.current;
        } else {
          track.classList.remove("cd-dragging");
        }
      }
      rafId.current = requestAnimationFrame(tick);
    }
    rafId.current = requestAnimationFrame(tick);
    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, []);

  function handleTrackMouseMove(event: PointerEvent<HTMLUListElement>) {
    const track = trackRef.current;
    if (!track || dragState.current.isDown || reduceMotion.current) return;

    const rect = track.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const edgeWidth = rect.width * EDGE_ZONE;

    if (x < edgeWidth) {
      // Near the left edge — scroll left, faster the closer to the edge.
      const proximity = 1 - Math.max(x, 0) / edgeWidth;
      autoScrollSpeed.current = -proximity * MAX_SPEED;
      setShowHint(false);
    } else if (x > rect.width - edgeWidth) {
      // Near the right edge — scroll right.
      const proximity = 1 - Math.max(rect.width - x, 0) / edgeWidth;
      autoScrollSpeed.current = proximity * MAX_SPEED;
      setShowHint(false);
    } else {
      autoScrollSpeed.current = 0;
    }
  }

  function handleTrackMouseLeave() {
    autoScrollSpeed.current = 0;
  }

  function handlePointerDown(event: PointerEvent<HTMLUListElement>) {
    const track = trackRef.current;
    if (!track) return;
    autoScrollSpeed.current = 0;
    dragState.current = {
      isDown: true,
      startX: event.clientX,
      scrollLeft: track.scrollLeft,
      moved: false,
    };
    track.classList.add("cd-dragging");
    setShowHint(false);
  }

  function handlePointerMove(event: PointerEvent<HTMLUListElement>) {
    handleTrackMouseMove(event);

    const track = trackRef.current;
    const state = dragState.current;
    if (!state.isDown || !track) return;
    const delta = event.clientX - state.startX;
    if (Math.abs(delta) > 4) state.moved = true;
    track.scrollLeft = state.scrollLeft - delta;
  }

  function endDrag() {
    const track = trackRef.current;
    dragState.current.isDown = false;
    track?.classList.remove("cd-dragging");
  }

  function handlePointerLeaveTrack() {
    endDrag();
    handleTrackMouseLeave();
    clearHoverSwitchTimer();
    setSpotlightIndex(null);
  }

  function clearHoverSwitchTimer() {
    if (hoverSwitchTimer.current !== null) {
      window.clearTimeout(hoverSwitchTimer.current);
      hoverSwitchTimer.current = null;
    }
  }

  function scheduleSpotlight(index: number | null) {
    clearHoverSwitchTimer();
    hoverSwitchTimer.current = window.setTimeout(() => {
      setSpotlightIndex(index);
    }, HOVER_SWITCH_DELAY);
  }

  useEffect(() => clearHoverSwitchTimer, []);

  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    const ratio = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
    setProgress(Math.min(1, Math.max(0, ratio)));

    const cardWidth = track.scrollWidth / CAKES.length;
    const index = Math.round(track.scrollLeft / cardWidth);
    setActiveIndex(Math.min(CAKES.length - 1, Math.max(0, index)));
  }

  function handleCardClick(cakeId: string) {
    if (dragState.current.moved) return; // was a drag, not a click
    onSelectCake(cakeId);
  }

  return (
    <section
      id="menu"
      className="relative overflow-hidden bg-[var(--cd-bg-alt)] py-20 sm:py-28"
    >
      <Watermark text="Artisan" top="30%" />

      <div ref={sectionRef} className="cd-reveal relative z-10">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <p className="flex items-center gap-3 text-xs font-medium tracking-[0.3em] text-[var(--cd-gold)] uppercase">
            <span aria-hidden="true" className="h-px w-8 bg-[var(--cd-gold-soft)]" />
            The Collection
          </p>
          <h2 className="cd-font-display mt-5 max-w-xl text-3xl tracking-tight text-[var(--cd-cream)] sm:text-4xl">
            Every cake, hand-finished to order.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--cd-cream-muted)]">
            Hover a cake to see its notes, move your cursor to the edges to
            glide through, or select one for the full tasting details.
          </p>

          {showHint && (
            <p className="mt-6 flex items-center gap-2 text-xs tracking-wide text-[var(--cd-cream-soft)]">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
                <path
                  d="M8 12h8M8 12l3-3M8 12l3 3M16 12l-3-3M16 12l-3 3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Hover the edges or drag to explore
            </p>
          )}
        </div>

        <ul
          ref={trackRef}
          id="tastings"
          className="cd-slider-track mt-10 flex touch-pan-y gap-5 overflow-x-auto px-5 pb-4 sm:gap-6 sm:px-8"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={handlePointerLeaveTrack}
          onScroll={handleScroll}
        >
          {CAKES.map((cake, index) => {
            const isActive = index === spotlightIndex;
            return (
              <li
                key={cake.id}
                className="shrink-0 scroll-ml-5 snap-start"
                style={{ width: isActive ? "18rem" : "15rem" }}
                onMouseEnter={() => scheduleSpotlight(index)}
                onMouseLeave={() => scheduleSpotlight(null)}
              >
                <button
                  type="button"
                  onClick={() => handleCardClick(cake.id)}
                  className={`group block w-full overflow-hidden rounded-2xl border text-left transition-[width,border-color] duration-300 ${
                    isActive
                      ? "border-[var(--cd-gold)] bg-[var(--cd-surface-raised)]"
                      : "border-[var(--cd-border)] bg-[var(--cd-surface)]"
                  }`}
                >
                  <div className="aspect-[3/4] w-full overflow-hidden">
                    <img
                      src={cake.image}
                      alt={cake.name}
                      draggable={false}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="cd-font-display text-lg text-[var(--cd-cream)]">
                      {cake.name}
                    </h3>
                    <p className="mt-1 text-sm font-medium text-[var(--cd-gold-strong)]">
                      {cake.price}
                    </p>

                    {isActive && (
                      <div className="mt-3 space-y-3">
                        <p className="text-sm leading-relaxed text-[var(--cd-cream-muted)]">
                          {cake.description}
                        </p>
                        <ul className="flex flex-wrap gap-1.5">
                          {cake.flavors.map((flavor) => (
                            <li
                              key={flavor}
                              className="rounded-full border border-[var(--cd-border-strong)] px-2.5 py-1 text-[10px] text-[var(--cd-cream-muted)]"
                            >
                              {flavor}
                            </li>
                          ))}
                        </ul>
                        <span className="cd-btn cd-btn-solid w-full !py-2.5 text-xs">
                          Add to Cart
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Progress counter */}
        <div className="mx-auto mt-4 flex max-w-7xl items-center gap-4 px-5 sm:px-8">
          <span className="text-xs tabular-nums text-[var(--cd-cream-soft)]">
            {String(activeIndex + 1).padStart(2, "0")}
          </span>
          <div className="h-px flex-1 bg-[var(--cd-border)]">
            <div
              className="h-px bg-[var(--cd-gold)] transition-[width]"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <span className="text-xs tabular-nums text-[var(--cd-cream-soft)]">
            {String(CAKES.length).padStart(2, "0")}
          </span>
        </div>
      </div>
    </section>
  );
}
