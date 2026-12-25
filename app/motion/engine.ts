import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

// Imported on demand by ~/utils/motion. Import GSAP and Lenis only here, so
// both stay out of the entry bundle.
gsap.registerPlugin(ScrollTrigger);

// Lenis smooths the mouse wheel only; keyboard, touch and "reduce motion"
// scrolling stay native.
const lenis = new Lenis({ allowNestedScroll: true, stopInertiaOnNavigate: true });

// One frame loop for both libraries, as Lenis documents for ScrollTrigger.
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

// Lenis ignores native scrolling while it animates, which would undo a key
// press, a focus change or a scrollbar drag. Let any other input take over.
for (const type of ["keydown", "focusin", "pointerdown"]) {
  window.addEventListener(
    type,
    () => {
      if (lenis.isScrolling === "smooth") lenis.reset();
    },
    { capture: true },
  );
}

export { gsap, lenis };
