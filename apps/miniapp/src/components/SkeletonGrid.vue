<script setup lang="ts">
withDefaults(
  defineProps<{
    count?: number;
    columns?: number;
    /** 占位卡片高度，rpx，需与本页真实卡片一致 */
    itemHeight?: number;
    gap?: number;
  }>(),
  { count: 6, columns: 2, itemHeight: 540, gap: 24 },
);
</script>

<template>
  <view class="grid" :style="{ gap: gap + 'rpx' }">
    <view
      v-for="i in count"
      :key="i"
      class="skeleton"
      :style="{ height: itemHeight + 'rpx' }"
    >
      <view class="thumb" />
      <view class="line w70" />
      <view class="line w45" />
      <view class="line w30" />
    </view>
  </view>
</template>

<style scoped lang="scss">
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.skeleton {
  background: #fff;
  border-radius: $radius;
  overflow: hidden;
  padding-bottom: 24rpx;
}
.thumb {
  width: 100%;
  height: 320rpx;
}
.line {
  height: 26rpx;
  border-radius: 8rpx;
  margin: 20rpx 24rpx 0;
}
.w70 {
  width: 70%;
}
.w45 {
  width: 45%;
}
.w30 {
  width: 30%;
}
.thumb,
.line {
  background: linear-gradient(90deg, #eceeea 25%, #f6f7f4 37%, #eceeea 63%);
  background-size: 400% 100%;
  animation: shimmer 1.4s ease infinite;
}
@keyframes shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>
