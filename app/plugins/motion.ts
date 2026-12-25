import type { Directive } from "vue";

/**
 * v-reveal: the element rises into place when it scrolls into view. Elements
 * that arrive together are staggered.
 *
 * An IntersectionObserver decides when, because filtering and loading move the
 * cards around and would leave precomputed scroll positions out of date.
 * Server-rendered content is never hidden once the visitor may have seen it,
 * and stays visible if GSAP does not load.
 */
function createReveal(): Directive<HTMLElement> {
  let observer: IntersectionObserver | undefined;

  const hide = (el: HTMLElement) => {
    el.dataset.reveal = "";
    loadedMotionEngine()?.gsap.set(el, { opacity: 0, y: 32 });
  };

  const show = (targets: HTMLElement[]) => {
    for (const el of targets) observer?.unobserve(el);
    // Also with reduced motion turned on meanwhile: CSS then shows the element
    // at once, and this removes the inline styles that would hide it later.
    loadedMotionEngine()?.gsap.to(targets, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: 0.06,
      clearProps: "opacity,transform",
      onComplete: () => targets.forEach((el) => delete el.dataset.reveal),
    });
  };

  const observe = (el: HTMLElement) => {
    observer ??= new IntersectionObserver(
      (entries) => {
        const arrived: HTMLElement[] = [];
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          const el = target as HTMLElement;
          if (el.dataset.reveal === undefined) {
            // First report after hydration: hide only what is still below.
            if (boundingClientRect.top >= window.innerHeight) hide(el);
            else observer?.unobserve(el);
          } else if (isIntersecting) {
            arrived.push(el);
          }
        }
        if (arrived.length) show(arrived);
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(el);
  };

  return {
    mounted(el) {
      if (motionEngine()) {
        hide(el);
        observe(el);
        return;
      }
      void loadMotion().then((engine) => {
        if (engine && el.isConnected) observe(el);
      });
    },
    unmounted(el) {
      observer?.unobserve(el);
      loadedMotionEngine()?.gsap.killTweensOf(el);
    },
  };
}

export default defineNuxtPlugin((nuxtApp) => {
  // The server only has to know the directive exists.
  nuxtApp.vueApp.directive("reveal", import.meta.client ? createReveal() : {});
  if (import.meta.server) return;

  void loadMotion();
  // The router sets the scroll position one frame after page:loading:end. Hold
  // Lenis until then, or wheel inertia would scroll the new page away, and have
  // it measure the new page, whose height it would otherwise learn too late.
  // Filters only change the query: the page stays, and so does its scrolling.
  let leavingPage = false;
  useRouter().beforeEach((to, from) => {
    leavingPage = to.path !== from.path;
  });
  nuxtApp.hook("page:loading:end", () => {
    const lenis = loadedMotionEngine()?.lenis;
    if (!leavingPage || !lenis) return;
    leavingPage = false;
    lenis.stop();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        lenis.resize();
        lenis.start();
      }),
    );
  });
});
