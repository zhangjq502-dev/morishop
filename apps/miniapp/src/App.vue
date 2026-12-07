<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { useCartStore } from './stores/cart';

// 应用级生命周期负责购物车角标。页面级 onShow 则用于处理进入某个具体页面时的数据刷新。
const cart = useCartStore();

onLaunch(() => {
  // 冷启动就把购物车角标对齐，避免进购物车页才出现数字
  if (uni.getStorageSync('token')) void cart.load();
});

onShow(() => {
  // 从后台切回前台时同步一次，token 失效或下单后角标立即更新
  cart.syncBadge();
});
</script>
<style lang="scss">
@import './styles/tokens.scss';
page {
  background: $background;
  color: $text;
  font-family: sans-serif;
}
.page {
  padding: $space;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
}
.section-title {
  font-size: 36rpx;
  font-weight: 600;
  margin: 40rpx 0 24rpx;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $gap;
}
button::after {
  border: 0;
}
button {
  font-size: 28rpx;
  margin: 20rpx 0;
  background: #244b43;
  color: white;
}
button[disabled] {
  opacity: 0.45;
}
.panel {
  background: white;
  padding: 28rpx;
  border-radius: 16rpx;
  margin: 24rpx 0;
  font-size: 28rpx;
  line-height: 1.8;
}
input,
textarea,
picker {
  background: #fff;
  padding: 24rpx;
  margin: 20rpx 0;
  border-radius: 12rpx;
  font-size: 28rpx;
}
.muted {
  color: #6b746f;
  font-size: 24rpx;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.error {
  color: #a83832;
  padding: 20rpx;
}
</style>
