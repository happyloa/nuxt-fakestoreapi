<script setup lang="ts">
const usersStore = useUsersStore();
const search = ref("");
const { t } = useI18n();

definePageMeta({ middleware: "auth" });

const { status, error, refresh } = await useLazyAsyncData("users", async () => {
  await usersStore.loadUsers();
  return true;
});
const loading = usePageLoading(status, () => usersStore.loaded);

const filteredUsers = computed(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return usersStore.users;
  return usersStore.users.filter((user) => {
    return (
      user.username.toLowerCase().includes(term) ||
      user.email.toLowerCase().includes(term) ||
      `${user.name.firstname} ${user.name.lastname}`.toLowerCase().includes(term)
    );
  });
});

usePageSeo(() => ({
  title: t("seo.users.title"),
  description: t("seo.users.description"),
}));
</script>

<template>
  <div class="space-y-6">
    <UserList
      :users="filteredUsers"
      :loading="loading"
      :error="error ? t('errors.load') : ''"
      :search="search"
      @retry="refresh()"
      @update:search="search = $event"
    />
  </div>
</template>
