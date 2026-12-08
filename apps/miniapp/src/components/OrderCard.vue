<script setup lang="ts">
import { computed } from 'vue';
import { orderStatusLabels, type Order } from '@morishop/shared';
import PriceText from './PriceText.vue';

const props = defineProps<{ order: Order; compact?: boolean }>();
const lines = computed(() =>
  props.compact ? props.order.items.slice(0, 2) : props.order.items,
);
const totalQuantity = computed(() =>
  props.order.items.reduce((sum, item) => sum + item.quantity, 0),
);
const amountLabel = computed(() => {
  if (props.order.status === 'PENDING_PAYMENT') return '应付';
  return props.order.payment?.status === 'PAID' ? '实付' : '订单金额';
});
const statusTone = computed(() => {
  if (props.order.status === 'PENDING_PAYMENT') return 'order-status--due';
  if (['PENDING_SHIPMENT', 'SHIPPED', 'COMPLETED'].includes(props.order.status))
    return 'order-status--active';
  return '';
});
const placedAt = computed(() => {
  const date = new Date(props.order.createdAt);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (number: number) => String(number).padStart(2, '0');
  return (
    [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join(
      '.',
    ) +
    ' ' +
    [pad(date.getHours()), pad(date.getMinutes())].join(':')
  );
});
</script>

<template>
  <view class="order-card">
    <view class="order-heading">
      <view class="order-meta">
        <text class="order-no">订单号 {{ order.orderNo }}</text>
        <text v-if="placedAt" class="order-date">{{ placedAt }}</text>
      </view>
      <text class="order-status" :class="statusTone">{{
        orderStatusLabels[order.status]
      }}</text>
    </view>
    <view v-for="item in lines" :key="item.id" class="order-line">
      <view class="thumbnail">
        <image
          v-if="item.image"
          class="product-photo"
          :src="item.image"
          mode="aspectFill"
          lazy-load
        />
        <image
          v-else
          class="product-fallback"
          src="/static/user-order.png"
          mode="aspectFit"
        />
      </view>
      <view class="line-description">
        <text class="product-name">{{ item.productName }}</text>
        <text class="product-spec">{{
          Object.values(item.skuSnapshot).join(' / ')
        }}</text>
      </view>
      <text class="quantity">×{{ item.quantity }}</text>
    </view>
    <view class="order-footer">
      <text class="order-count">共 {{ totalQuantity }} 件</text>
      <view class="order-total">
        <text class="amount-label">{{ amountLabel }}</text>
        <PriceText :value="order.payableCents" />
        <view v-if="compact" class="details-chevron" />
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.order-card {
  padding: 26rpx;
  border-radius: 24rpx;
  background: white;
}
.order-heading,
.order-line,
.order-footer,
.order-total {
  display: flex;
  align-items: center;
}
.order-heading,
.order-footer {
  justify-content: space-between;
}
.order-meta,
.line-description {
  display: flex;
  flex-direction: column;
  gap: 7rpx;
  min-width: 0;
}
.order-heading {
  gap: 12rpx;
  margin-bottom: 24rpx;
}
.order-no {
  color: $text;
  font-size: 23rpx;
  word-break: break-all;
}
.order-date,
.product-spec,
.quantity,
.order-count,
.amount-label {
  color: $muted;
  font-size: 23rpx;
}
.order-status {
  flex-shrink: 0;
  padding: 8rpx 16rpx;
  border-radius: 99rpx;
  color: $muted;
  background: #f0f1ed;
  font-size: 23rpx;
  font-weight: 600;
}
.order-status--active {
  color: $primary;
  background: #eaf2eb;
}
.order-status--due {
  color: #7d542d;
  background: #f7ecdc;
}
.order-line {
  gap: 18rpx;
  padding: 14rpx 0;
}
.thumbnail {
  display: flex;
  flex: 0 0 96rpx;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  overflow: hidden;
  border-radius: $radius;
  background: #edf3ee;
}
.product-photo {
  width: 100%;
  height: 100%;
}
.product-fallback {
  width: 42rpx;
  height: 42rpx;
}
.line-description {
  flex: 1;
}
.product-name {
  color: $text;
  font-size: 28rpx;
  font-weight: 600;
  word-break: break-word;
}
.product-spec {
  word-break: break-word;
}
.order-footer {
  margin-top: 12rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #edf0ea;
}
.order-total {
  gap: 10rpx;
  font-size: 31rpx;
}
.details-chevron {
  width: 10rpx;
  height: 10rpx;
  margin-left: 4rpx;
  border-top: 2rpx solid $muted;
  border-right: 2rpx solid $muted;
  transform: rotate(45deg);
}
</style>
