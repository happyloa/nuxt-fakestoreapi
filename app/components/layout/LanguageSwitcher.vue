<script setup lang="ts">
import { latest } from "~/middleware/latest.global";

const { locale, setLocale, loadLocaleMessages, getLocaleMessage, t } = useI18n();
const notifications = useNotificationsStore();
const localePath = useLocalePath();
const getRouteBaseName = useRouteBaseName();
const nextLocale = computed(() => (locale.value === "zh" ? "en" : "zh"));
// 可見文字必須包含在無障礙名稱裡（語音控制以畫面上的字點選）。
const visibleLabel = computed(() => (nextLocale.value === "en" ? "EN" : "繁中"));
const accessibleLabel = computed(
  () =>
    `${visibleLabel.value} – ${t("header.language.toggleLabel", {
      next: nextLocale.value === "en" ? "English" : "繁體中文",
    })}`,
);
const isSwitching = ref(false);
const toggle = async () => {
  if (isSwitching.value) return;
  isSwitching.value = true;
  try {
    // 語系檔載入失敗時 i18n 只會記錄警告；先確認有內容，畫面才不會變成一堆 key。
    const next = nextLocale.value;
    await loadLocaleMessages(next);
    if (!Object.keys(getLocaleMessage(next)).length) {
      notifications.error(t("errors.load"));
      return;
    }
    // 還在換頁時，改開那一頁的另一個語言版本；setLocale 只認得目前這一頁。
    const to = latest.changing ? latest.to : undefined;
    const name = to && getRouteBaseName(to);
    if (!to || typeof name !== "string") return await setLocale(next);
    const { params, query, hash } = to;
    await navigateTo(localePath({ name, params, query, hash }, next));
  } finally {
    isSwitching.value = false;
  }
};
</script>
<template>
  <button
    type="button"
    class="flex h-11 min-w-11 items-center justify-center px-2 text-[13px] sm:text-[0.8125rem] font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-paper"
    :aria-label="accessibleLabel"
    @click="toggle"
  >
    <span :lang="nextLocale === 'en' ? 'en' : 'zh-TW'">{{ visibleLabel }}</span>
  </button>
</template>
