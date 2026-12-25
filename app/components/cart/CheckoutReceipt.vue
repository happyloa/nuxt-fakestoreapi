<script setup lang="ts">
import type { CartReceipt } from "~/utils/cart";

defineProps<{ receipt: CartReceipt }>();
</script>

<template>
  <div class="space-y-4">
    <p class="wrap-anywhere text-sm">
      {{ $t("cart.orderNumber") }} <span class="font-mono">#{{ receipt.id }}</span>
    </p>
    <ul role="list" class="divide-y divide-rule dark:divide-rule-dark">
      <li
        v-for="item in receipt.items"
        :key="item.id"
        class="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-3 py-4 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4"
      >
        <span
          class="flex h-12 w-12 items-center justify-center bg-plate forced-color-adjust-none p-1.5 sm:h-16 sm:w-16"
          ><img
            :src="productImage(item.image)"
            alt=""
            width="64"
            height="64"
            loading="lazy"
            class="max-h-full object-contain mix-blend-multiply"
        /></span>
        <div class="min-w-0 flex-1">
          <p lang="en" class="wrap-anywhere text-sm font-semibold">
            {{ item.title }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {{ item.quantity }} × {{ $n(item.price, "currency") }}
          </p>
        </div>
        <span class="col-start-2 text-sm font-bold tabular-nums sm:col-start-auto">{{
          $n((Math.round(item.price * 100) * item.quantity) / 100, "currency")
        }}</span>
      </li>
    </ul>
    <p
      class="border-t border-rule pt-4 text-right text-xl font-bold tabular-nums dark:border-rule-dark"
    >
      {{ $t("cart.summary.total", { total: $n(receipt.total, "currency") }) }}
    </p>
  </div>
</template>
