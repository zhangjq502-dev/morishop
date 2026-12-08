<script setup lang="ts">
import { ref } from 'vue';
import { onReachBottom, onShow } from '@dcloudio/uni-app';
import {
  orderStatusLabels,
  type CursorPage,
  type Order,
} from '@morishop/shared';
import OrderCard from '../../components/OrderCard.vue';
import { usePagedList } from '../../composables/usePagedList';
import { go, request } from '../../services/request';

const filters = [
  { value: '', label: '全部' },
  ...Object.entries(orderStatusLabels).map(([value, label]) => ({
    value,
    label,
  })),
];
const status = ref('');
const { items, loading, finished, error, reset, more } = usePagedList<Order>(
  (cursor) =>
    request<CursorPage<Order>>(
      '/orders?limit=20' +
        (status.value ? '&status=' + status.value : '') +
        (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
      'GET',
      undefined,
      {},
      { ttl: 0 },
    ),
);

function selectStatus(next: string) {
  if (next === status.value) return;
  status.value = next;
  void reset();
}

function explore() {
  uni.switchTab({ url: '/pages/index/index' });
}

// 返回列表时重新读取订单状态。分页组合函数会丢弃切换筛选后的旧响应。
onShow(() => void reset());
onReachBottom(() => {
  if (items.value.length && !error.value) void more();
});
</script>

<template>
  <view class="page order-list">
    <scroll-view class="filter-scroll" scroll-x :show-scrollbar="false">
      <view class="filters">
        <button
          v-for="filter in filters"
          :key="filter.value"
          class="filter"
          :class="{ 'filter--active': filter.value === status }"
          @click="selectStatus(filter.value)"
        >
          {{ filter.label }}
        </button>
      </view>
    </scroll-view>

    <view v-if="loading && !items.length" class="list-state">
      <text class="state-text">正在加载订单…</text>
    </view>

    <view v-else-if="error && !items.length" class="list-state">
      <text class="state-title">订单加载失败</text>
      <text class="state-text">{{ error }}</text>
      <button class="state-action" @click="reset">重新加载</button>
    </view>

    <view v-else-if="!items.length" class="list-state">
      <view class="state-icon">
        <image
          class="state-image"
          src="/static/user-order.png"
          mode="aspectFit"
        />
      </view>
      <text class="state-title">{{
        status ? '暂无' + orderStatusLabels[status] + '订单' : '还没有订单'
      }}</text>
      <button v-if="status" class="state-action" @click="selectStatus('')">
        查看全部订单
      </button>
      <button v-else class="state-action" @click="explore">去逛逛</button>
    </view>

    <view v-else class="orders">
      <view
        v-for="order in items"
        :key="order.id"
        @click="go('/subpackages/order/detail?id=' + order.id)"
      >
        <OrderCard :order="order" compact />
      </view>
      <view v-if="loading" class="list-footer">正在加载更多…</view>
      <button v-else-if="error" class="load-button" @click="more">
        加载失败，点此重试
      </button>
      <button v-else-if="!finished" class="load-button" @click="more">
        加载更多
      </button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.filter-scroll {
  position: sticky;
  top: 0;
  z-index: 1;
  width: 100%;
  margin-bottom: $gap;
  background: $background;
}
.filters {
  display: inline-flex;
  gap: 12rpx;
  padding: 6rpx 0 10rpx;
  white-space: nowrap;
}
.filter {
  flex: 0 0 auto;
  margin: 0;
  padding: 0 25rpx;
  border-radius: 999rpx;
  color: $muted;
  background: white;
  font-size: 25rpx;
  line-height: 64rpx;
}
.filter--active {
  color: #fff;
  background: $primary;
  font-weight: 600;
}
.orders {
  display: flex;
  flex-direction: column;
  gap: $gap;
}
.list-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 84rpx 28rpx;
  border-radius: 24rpx;
  background: white;
  text-align: center;
}
.state-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  margin-bottom: 8rpx;
  border-radius: 50%;
  background: #edf3ee;
}
.state-image {
  width: 54rpx;
  height: 54rpx;
}
.state-title {
  color: $text;
  font-size: 32rpx;
  font-weight: 600;
}
.state-text,
.list-footer {
  color: $muted;
  font-size: 25rpx;
}
.list-footer {
  padding: 16rpx;
  text-align: center;
}
.state-action,
.load-button {
  margin: 8rpx 0 0;
  padding: 0 30rpx;
  border-radius: 999rpx;
  color: $primary;
  background: #edf3ee;
  font-size: 25rpx;
  line-height: 64rpx;
}
.load-button {
  align-self: center;
}
</style>
