<script setup lang="ts">
import { orderStatusLabels, type Order } from '@morishop/shared';
import PriceText from './PriceText.vue';
defineProps<{ order: Order }>();
</script>
<template>
  <view class="panel"
    ><view>{{ order.orderNo }} · {{ orderStatusLabels[order.status] }}</view
    ><view v-for="i in order.items" :key="i.id"
      >{{ i.productName }} × {{ i.quantity }}</view
    ><PriceText :value="order.payableCents"
  /></view>
</template>
