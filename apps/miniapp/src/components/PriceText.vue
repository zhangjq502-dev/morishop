<script setup lang="ts">
import { formatPrice } from '@morishop/shared';
defineProps<{ value: number }>();
</script>
<template>
  <text class="price">¥ {{ formatPrice(value) }}</text>
</template>
<style scoped lang="scss">
.price {
  color: $primary;
  font-weight: 600;
}
</style>
