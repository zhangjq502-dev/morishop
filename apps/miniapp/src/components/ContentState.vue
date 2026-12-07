<script setup lang="ts">
defineProps<{ message: string; retry?: boolean }>();
defineEmits<{ retry: [] }>();
</script>
<template>
  <view class="state"
    ><text>{{ message }}</text
    ><button v-if="retry" @click="$emit('retry')">重新加载</button></view
  >
</template>
<style scoped lang="scss">
.state {
  padding: 80rpx 24rpx;
  text-align: center;
  color: $muted;
  font-size: 28rpx;
}
button {
  margin-top: 24rpx;
  color: $primary;
}
</style>
