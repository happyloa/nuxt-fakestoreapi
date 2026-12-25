import { defineStore } from "pinia";

type Theme = "light" | "dark";

const STORAGE_KEY = "theme";

export const useThemeStore = defineStore("theme", {
  state: () => ({
    /** 訪客自己選的主題；null 代表跟隨系統 */
    preference: null as Theme | null,
    resolved: "dark" as Theme,
  }),
  actions: {
    apply(theme: Theme) {
      this.resolved = theme;
      // color-scheme 由 tailwind.css 的 :root / .dark 規則決定。
      document.documentElement.classList.toggle("dark", theme === "dark");
    },
    toggle() {
      this.preference = this.resolved === "dark" ? "light" : "dark";
      this.apply(this.preference);
      try {
        localStorage.setItem(STORAGE_KEY, this.preference);
      } catch {
        // 瀏覽器不允許儲存時，選擇只在這次造訪有效。
      }
    },
    /** 只在瀏覽器執行一次：讀取儲存的選擇，並跟隨系統主題的變更 */
    hydrate() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === "light" || stored === "dark") this.preference = stored;
      } catch {
        // 讀不到時跟隨系統。
      }
      const system = window.matchMedia("(prefers-color-scheme: dark)");
      const follow = () => this.apply(this.preference ?? (system.matches ? "dark" : "light"));
      follow();
      system.addEventListener("change", follow);
    },
  },
});
