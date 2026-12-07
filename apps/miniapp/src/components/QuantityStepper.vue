<script setup lang="ts">
defineProps<{ modelValue: number; max: number }>();
defineEmits<{ 'update:modelValue': [value: number] }>();
</script>
<template>
  <view class="step"
    ><button
      :disabled="modelValue <= 1"
      @click="$emit('update:modelValue', modelValue - 1)"
    >
      −</button
    ><text>{{ modelValue }}</text
    ><button
      :disabled="modelValue >= max"
      @click="$emit('update:modelValue', modelValue + 1)"
    >
      ＋
    </button></view
  >
</template>
<style scoped>
.step {
  display: flex;
  align-items: center;
  gap: 20rpx;
}
.step button {
  font-size: 28rpx;
  margin: 0;
  line-height: 60rpx;
  width: 60rpx;
  padding: 0;
}
</style>
