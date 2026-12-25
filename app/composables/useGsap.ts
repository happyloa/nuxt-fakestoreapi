type MotionEngine = NonNullable<Awaited<ReturnType<typeof loadMotion>>>;

/**
 * 在元件內建立 GSAP 動畫：選擇器只作用於 scope 內，卸載或使用者改為
 * 「減少動態」時，gsap.matchMedia 會還原所有動畫與行內樣式。
 */
export function useGsap(
  scope: Readonly<Ref<HTMLElement | null>>,
  setup: (engine: MotionEngine, root: HTMLElement) => (() => void) | undefined,
) {
  let media: gsap.MatchMedia | undefined;
  let unmounted = false;

  onMounted(async () => {
    const engine = await loadMotion();
    const root = scope.value;
    if (!engine || !root || unmounted) return;
    media = engine.gsap.matchMedia(root);
    media.add("(prefers-reduced-motion: no-preference)", () => setup(engine, root));
  });
  onBeforeUnmount(() => {
    unmounted = true;
    media?.revert();
  });
}
