<script setup lang="ts">
defineOptions({ inheritAttrs: false });
const emit = defineEmits<{ submit: [] }>();
const { t } = useI18n();
const errorId = useId();
const error = ref("");
let invalid: HTMLElement | undefined;

function clearError() {
  invalid?.removeAttribute("aria-invalid");
  invalid?.removeAttribute("aria-describedby");
  invalid = undefined;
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
      ? "number"
      : missing
        ? "required"
        : badUrl || field.validity.typeMismatch
          ? "url"
          : "number";
    invalid = field;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", errorId);
    nextTick(() => field.focus());
    return;
  }
  emit("submit");
}
</script>

<template>
  <form v-bind="$attrs" novalidate @submit.prevent="submit" @input="clearError">
    <slot />
    <BaseAlert v-if="error" :id="errorId" variant="error">
      {{ t("validation." + error) }}
    </BaseAlert>
  </form>
</template>
