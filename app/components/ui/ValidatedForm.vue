<script setup lang="ts">
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ submit: []; invalid: [] }>();
const { t } = useI18n();
const errorId = useId();
const error = ref("");
const invalid = shallowRef<HTMLElement>();
// 訊息放在出錯的欄位下方；放在 label 外，才不會變成欄位名稱的一部分。
const errorSlot = computed(() => (invalid.value?.closest("label") ?? invalid.value)?.parentElement);

function clearError() {
  invalid.value?.removeAttribute("aria-invalid");
  invalid.value?.removeAttribute("aria-describedby");
  invalid.value = undefined;
  error.value = "";
}

function submit(event: Event) {
  clearError();
  const form = event.currentTarget as HTMLFormElement;
  for (const field of form.elements) {
    if (!(
      field instanceof HTMLInputElement ||
      field instanceof HTMLSelectElement ||
      field instanceof HTMLTextAreaElement
    ))
      continue;
    if (!field.willValidate) continue;
    const missing = field.required && !field.value.trim();
    const badUrl =
      field instanceof HTMLInputElement &&
      field.type === "url" &&
      field.value &&
      !/^https?:\/\//i.test(field.value);
    if (!missing && !badUrl && field.validity.valid) continue;
    error.value = field.validity.badInput
      ? field.type === "date"
        ? "date"
        : "number"
      : missing
        ? "required"
        : badUrl || field.validity.typeMismatch
          ? "url"
          : "number";
    invalid.value = field;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", errorId);
    nextTick(() => field.focus());
    emit("invalid");
    return;
  }
  emit("submit");
}
</script>

<template>
  <form v-bind="$attrs" novalidate @submit.prevent="submit" @input="clearError">
    <slot />
    <Teleport v-if="error" :to="errorSlot">
      <BaseAlert :id="errorId" variant="error" class="mt-2">
        {{ t("validation." + error) }}
      </BaseAlert>
    </Teleport>
  </form>
</template>
