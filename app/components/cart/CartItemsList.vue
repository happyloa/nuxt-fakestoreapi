<script setup lang="ts">
import { MAX_LINE_QUANTITY } from "#shared/utils/limits";
import type { CartItem } from "~/utils/cart";

defineEmits<{
  increment: [id: number];
  decrement: [id: number];
  remove: [id: number];
}>();

defineProps<{ items: CartItem[]; loading: boolean }>();

// 到達上下限時用 aria-disabled 而非原生 disabled，焦點才不會從按鈕上掉落；
// 數量上下限由 cart store 把關。
const stepClass =
  "flex h-10 w-10 items-center justify-center text-base transition-colors hover:bg-slate-900 hover:text-paper aria-disabled:pointer-events-none aria-disabled:opacity-30 dark:hover:bg-paper dark:hover:text-slate-950";
</script>

<template>
  <section>
    <ul
      v-if="loading"
      class="divide-y divide-rule border-y border-rule dark:divide-rule-dark dark:border-rule-dark"
      aria-busy="true"
    >
      <li v-for="index in 3" :key="`cart-skeleton-${index}`" class="flex items-center gap-4 py-5">
        <BaseSkeleton class="size-20" />
        <div class="flex-1 space-y-2">
          <BaseSkeleton class="h-4 w-3/5" />
          <BaseSkeleton class="h-3 w-1/4" />
        </div>
      </li>
    </ul>
    <ul
      v-else-if="items.length"
      role="list"
      class="divide-y divide-rule border-y border-rule dark:divide-rule-dark dark:border-rule-dark"
    >
      <li
        v-for="item in items"
        :key="item.id"
        class="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 py-5 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto] sm:items-center"
      >
        <span class="relative aspect-square bg-plate forced-color-adjust-none"
          ><img
            :src="productImage(item.image)"
            alt=""
            width="88"
            height="88"
            loading="lazy"
            class="absolute inset-0 size-full object-contain p-2 mix-blend-multiply"
        /></span>
        <div class="min-w-0">
          <p class="meta text-slate-500 dark:text-slate-400">
            {{ catalogNumber(item.id) }}
          </p>
          <h3 lang="en" class="mt-1 text-sm font-semibold leading-5 sm:text-[0.9375rem]">
            {{ item.title }}
          </h3>
          <p class="mt-1 text-sm tabular-nums text-slate-500 dark:text-slate-400">
            {{ $n(item.price, "currency") }}
          </p>
        </div>
        <div
          class="col-start-2 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 sm:col-start-auto sm:justify-end"
        >
          <div class="flex items-center border border-slate-900 dark:border-paper/70">
            <button
              type="button"
              :class="stepClass"
              :aria-disabled="item.quantity <= 1 || undefined"
              :aria-label="$t('cart.a11y.decreaseQty', { title: item.title })"
              @click="$emit('decrement', item.id)"
            >
              −
            </button>
            <span aria-live="polite" class="w-8 text-center text-sm font-semibold tabular-nums">{{
              item.quantity
            }}</span>
            <button
              type="button"
              :class="stepClass"
              :aria-disabled="item.quantity >= MAX_LINE_QUANTITY || undefined"
              :aria-label="$t('cart.a11y.increaseQty', { title: item.title })"
              @click="$emit('increment', item.id)"
            >
              +
            </button>
          </div>
          <div class="text-right">
            <p class="text-sm font-bold tabular-nums">
              {{ $n(lineCents(item) / 100, "currency") }}
            </p>
            <button
              type="button"
              class="min-h-6 py-1 text-xs text-slate-500 underline underline-offset-4 hover:text-slate-900 dark:text-slate-400 dark:hover:text-paper"
              :aria-label="$t('cart.a11y.removeItem', { title: item.title })"
              @click="$emit('remove', item.id)"
            >
              {{ $t("cart.remove") }}
            </button>
          </div>
        </div>
      </li>
    </ul>
    <p
      v-else
      class="border-y border-rule py-16 text-center text-sm text-slate-600 dark:border-rule-dark dark:text-slate-300"
    >
      {{ $t("cart.empty") }}
    </p>
  </section>
</template>
