<script setup lang="ts">
interface Props {
  loading?: boolean;
  error?: string;
}

withDefaults(defineProps<Props>(), {
  loading: false,
  error: "",
});

const emit = defineEmits<{
  submit: [credentials: { username: string; password: string }];
}>();

const form = reactive({
  username: "mor_2314",
  password: "83r5^_",
});

const submit = () => {
  emit("submit", { ...form });
};
</script>

<template>
  <div class="w-full space-y-6">
    <BaseSectionHeading
      :level="1"
      :title="$t('auth.login.title')"
      :description="$t('auth.login.subtitle')"
    />
    <p
      class="border-l-2 border-slate-400 bg-plate/60 px-4 py-3 font-mono text-xs leading-6 text-slate-600 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-300"
    >
      {{ $t("auth.login.demoHint") }}
    </p>
    <ValidatedForm class="space-y-4" @submit="submit">
      <!-- 頁面可操作之前就送出時，瀏覽器會重新載入本頁；留住登入後要回去的網址。 -->
      <input
        v-if="$route.query.redirect"
        type="hidden"
        name="redirect"
        :value="$route.query.redirect"
      />
      <BaseInput
        v-model="form.username"
        type="text"
        autocomplete="username"
        :label="$t('auth.login.username')"
        required
      />
      <BaseInput
        v-model="form.password"
        type="password"
        autocomplete="current-password"
        :label="$t('auth.login.password')"
        required
      />
      <BaseButton type="submit" :loading="loading" block>
        {{ $t("auth.login.submit") }}
      </BaseButton>
    </ValidatedForm>
    <BaseAlert v-if="error" variant="error">
      {{ error }}
    </BaseAlert>
  </div>
</template>
