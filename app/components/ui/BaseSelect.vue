<script setup lang="ts">
const model = defineModel<string | number>({ required: true });

withDefaults(
  defineProps<{
    label: string;
    placeholder?: string;
    options: { label: string; value: string | number }[];
    required?: boolean;
  }>(),
  { placeholder: "", required: false },
);

const selectId = useId();
</script>

<template>
  <div>
    <label :for="selectId" :class="FIELD_LABEL_CLASS">
      {{ label }}
      <span v-if="required" class="text-brand dark:text-brand-light" aria-hidden="true">*</span>
    </label>
    <select :id="selectId" v-model="model" :required="required" :class="FIELD_CONTROL_CLASS">
      <option v-if="placeholder" disabled value="">{{ placeholder }}</option>
      <option
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        class="text-slate-900 dark:text-slate-100"
      >
        {{ option.label }}
      </option>
    </select>
  </div>
</template>
