<script setup lang="ts">
import type { Coupon } from '@morishop/shared';
import PriceText from './PriceText.vue';
defineProps<{ coupon: Coupon }>();
</script>
<template>
  <view class="panel"
    ><view>{{ coupon.name }}</view
    ><PriceText :value="coupon.valueCents" /><text>
      满 {{ coupon.thresholdCents / 100 }} 元可用</text
    ><view>{{ coupon.validTo.slice(0, 10) }} 到期</view></view
  >
</template>
