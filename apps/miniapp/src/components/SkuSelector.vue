<script setup lang="ts">
import { computed } from 'vue';
import type { Sku } from '@morishop/shared';
// modelValue 是父页面持有的 SKU ID。组件负责展示已有的规格组合和库存，点击有货规格后通过 update:modelValue 通知父页面。
const props = defineProps<{ skus: Sku[]; modelValue: string }>();
defineEmits<{ 'update:modelValue': [id: string] }>();
const active = computed(() =>
  props.skus.find((s) => s.id === props.modelValue),
);
</script>
<template>
  <view class="panel"
    ><view>选择规格 · 库存 {{ active?.stock || 0 }}</view
    ><button
      v-for="s in skus"
      :key="s.id"
      :class="{ selected: s.id === modelValue }"
      :disabled="s.stock <= 0"
      @click="$emit('update:modelValue', s.id)"
    >
      {{ Object.values(s.specs).join(' / ')
      }}{{ s.stock <= 0 ? '（缺货）' : '' }}
    </button></view
  >
</template>
<style scoped lang="scss">
button {
  display: inline-block;
  font-size: 24rpx;
  margin: 20rpx 20rpx 0 0;
}
.selected {
  background: $primary;
  color: white;
}
</style>
