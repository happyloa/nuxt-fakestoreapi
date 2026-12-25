<script setup lang="ts">
import type { User } from "#shared/types/fakestore";

interface Props {
  users?: User[];
  loading?: boolean;
  error?: string;
  search?: string;
}

withDefaults(defineProps<Props>(), {
  users: () => [],
  loading: false,
  error: "",
  search: "",
});

const emit = defineEmits<{ "update:search": [value: string]; retry: [] }>();
</script>

<template>
  <section class="space-y-6" aria-labelledby="user-list-heading">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <BaseSectionHeading
        heading-id="user-list-heading"
        :level="1"
        :title="$t('users.list.title')"
        :description="$t('users.list.description')"
      />
      <BaseInput
        :model-value="search"
        type="search"
        autocomplete="off"
        class="sm:w-64"
        :label="$t('users.list.searchLabel')"
        :placeholder="$t('users.list.searchPlaceholder')"
        @update:model-value="emit('update:search', $event as string)"
      />
    </div>
    <div v-if="loading" class="grid gap-4 sm:grid-cols-2" aria-busy="true">
      <BaseSkeleton v-for="index in 4" :key="index" class="h-40 w-full" />
    </div>
    <BaseAlert v-else-if="error" variant="error">
      <p class="mb-3">{{ error }}</p>
      <BaseButton variant="outline" size="sm" @click="emit('retry')">{{
        $t("ui.retry")
      }}</BaseButton>
    </BaseAlert>
    <p
      v-else-if="!users.length"
      class="border border-rule px-6 py-14 text-center text-sm text-slate-600 dark:border-rule-dark dark:text-slate-300"
    >
      {{ $t("users.list.empty") }}
    </p>
    <ul v-else role="list" class="grid gap-6 sm:grid-cols-2">
      <li v-for="user in users" :key="user.id">
        <UserCard v-reveal :user="user" />
      </li>
    </ul>
  </section>
</template>
