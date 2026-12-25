import p5 from "p5/core";
import accessibility from "p5/accessibility";
import color from "p5/color";

// p5's modular build with only the parts its 2D canvas needs: about a third of
// the size of the full library. Import p5 only here, so it stays in its own
// chunk.
for (const register of [accessibility, color]) register(p5);

// p5 2.4 wraps these methods again for every sketch and never restores them,
// which would keep each removed sketch, and its whole page, in memory.
const colorPrototype = (p5 as unknown as { Color: { prototype: object } }).Color.prototype;
const colorMethods = Object.getOwnPropertyDescriptors(colorPrototype);

const SPACING = 16;
const REACH = 190;

/**
 * Draws a printed halftone screen into `host`: dots swell in a slow wave, and
 * around the pointer while it is over `area`. The first frame matches the static
 * `halftone` CSS pattern; `onStart` runs with it, so the two can be swapped
 * unnoticed. Returns the cleanup function.
 */
export function createHalftone(host: HTMLElement, area: HTMLElement, onStart: () => void) {
  const pointer = { x: 0, y: 0, strength: 0, target: 0 };
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let started = 0;

  area.addEventListener(
    "pointermove",
    (event) => {
      const box = host.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.target = 1;
    },
    { passive: true, signal },
  );
  area.addEventListener(
    "pointerleave",
    () => {
      pointer.target = 0;
    },
    { signal },
  );

  const sketch = new p5((p) => {
    p.setup = () => {
      // p5 sets up asynchronously, so the component may already be gone.
      if (signal.aborted) {
        void p.remove();
        return;
      }
      p.pixelDensity(Math.min(window.devicePixelRatio, 2));
      p.createCanvas(host.clientWidth, host.clientHeight);
      p.frameRate(30);

      const resize = new ResizeObserver(() => {
        if (p.width === host.clientWidth && p.height === host.clientHeight) return;
        p.resizeCanvas(host.clientWidth, host.clientHeight);
      });
      resize.observe(host);

      // Browsers pause hidden tabs by themselves; also stop when scrolled away.
      const visibility = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting) p.loop();
        else p.noLoop();
      });
      visibility.observe(host);

      signal.addEventListener("abort", () => {
        resize.disconnect();
        visibility.disconnect();
      });
    };

    p.draw = () => {
      if (signal.aborted) return;
      if (!started) {
        started = performance.now();
        onStart();
      }
      const seconds = (performance.now() - started) / 1000;
      const motion = Math.min(seconds, 1);
      pointer.strength += (pointer.target - pointer.strength) * 0.12;

      p.clear();
      // One path for all dots: p.circle() fills each of the ~1,500 separately,
      // which costs several times as much per frame.
      const context = p.drawingContext as CanvasRenderingContext2D;
      context.fillStyle = "rgb(29 32 26 / 0.23)";
      context.beginPath();
      for (let row = 0; row * SPACING < p.height; row++) {
        const y = (row + 0.5) * SPACING;
        // Every other row is shifted by half a step, like a real print screen.
        for (let x = row % 2 ? 0 : SPACING / 2; x <= p.width; x += SPACING) {
          const wave = Math.sin(x * 0.011 + seconds * 0.7) + Math.cos(y * 0.016 - seconds * 0.5);
          const near = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / REACH);
          const radius = 1.3 + wave * 0.45 * motion + near * near * 4.5 * pointer.strength;
          context.moveTo(x + radius, y);
          context.arc(x, y, radius, 0, Math.PI * 2);
        }
      }
      context.fill();
    };
  }, host);

  return () => {
    lifetime.abort();
    void sketch.remove();
    Object.defineProperties(colorPrototype, colorMethods);
  };
}
