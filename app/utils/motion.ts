type MotionEngine = typeof import("~/motion/engine");

let engine: MotionEngine | null = null;
let loading: Promise<MotionEngine | null> | undefined;

export const prefersReducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The engine once loaded, whatever the current preference: for cleaning up. */
export const loadedMotionEngine = () => engine;

/** The engine for starting motion, or null when it is unavailable or unwanted. */
export const motionEngine = () => (prefersReducedMotion() ? null : engine);

/**
 * Loads GSAP and Lenis once the page is interactive. Resolves to null for
 * visitors who prefer reduced motion and when the download fails, so callers
 * must leave their content visible until they get an engine.
 */
export function loadMotion() {
  if (prefersReducedMotion()) return Promise.resolve(null);
  return (loading ??= new Promise<void>((resolve) => onNuxtReady(() => resolve()))
    .then(() => import("~/motion/engine"))
    .then((module) => (engine = module))
    .catch(() => {
      loading = undefined;
      return null;
    }));
}

/** Smooth-scrolls to an element, below the sticky header, or to the page top. */
export function scrollPageTo(target: HTMLElement | "top") {
  const lenis = motionEngine()?.lenis;
  if (lenis) {
    // Focus or assistive technology may have moved the page in this very frame,
    // before Lenis heard of it; sync first, or the target would be off.
    lenis.reset();
    lenis.scrollTo(target);
    return;
  }
  const behavior = prefersReducedMotion() ? "auto" : "smooth";
  if (target === "top") window.scrollTo({ top: 0, behavior });
  else target.scrollIntoView({ behavior });
}
