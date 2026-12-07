<script setup lang="ts">
// 卡片传递商品 ID，详情页在 onLoad 中读取该参数，再向后端加载价格和可购买规格。
function open(id: string) {
  uni.navigateTo({ url: '/subpackages/product/detail?id=' + id });
}
import { formatPrice, type Product } from '@morishop/shared';
defineProps<{ product: Product }>();
</script>
<template>
  <view class="card" @click="open(product.id)"
    ><image
      class="image"
      :src="product.image"
      lazy-load
      mode="aspectFill"
    /><view class="info"
      ><text class="name">{{ product.name }}</text
      ><text class="tag">{{ product.tagline }}</text
      ><text class="price">¥ {{ formatPrice(product.priceCents) }}</text></view
    ></view
  >
</template>
<style scoped lang="scss">
.card {
  background: white;
  border-radius: $radius;
  overflow: hidden;
}
.image {
  width: 100%;
  height: 320rpx;
}
.info {
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.name {
  font-size: 28rpx;
}
.tag {
  font-size: 22rpx;
  color: $muted;
}
.price {
  font-size: 30rpx;
  color: $primary;
  font-weight: 600;
}
</style>
