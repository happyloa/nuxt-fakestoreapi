<script setup lang="ts">
import type { UpdateMethod } from "~/services/fakestore/client";

defineProps<{ idLabel: string }>();
const id = defineModel<string | number>("id", { required: true });
const method = defineModel<UpdateMethod>("method", { required: true });
const payload = defineModel<string>("payload", { required: true });
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <BaseInput
      v-model="id"
      type="number"
      min="1"
      :label="idLabel"
      required />
    <BaseSelect
      v-model="method"
      :label="$t('api.fields.method')"
      :options="[
        { label: 'PUT', value: 'PUT' },
        { label: 'PATCH', value: 'PATCH' },
      ]" />
  </div>
  <BaseTextarea
    v-model="payload"
    :label="$t('api.fields.payload')"
    :rows="6" />
</template>
