<script setup lang="ts">
import { ref } from 'vue';
import { request, go } from '../../services/request';
import { onShow, onReachBottom } from '@dcloudio/uni-app';
import {
  orderStatusLabels,
  type Order,
  type CursorPage,
} from '@morishop/shared';
import OrderCard from '../../components/OrderCard.vue';
import { usePage } from '../../composables/usePage';
const { busy, error, run } = usePage();
const items = ref<Order[]>([]);
const status = ref('');
const cursor = ref<string | null>(null);
async function load(reset = false) {
  await run(async () => {
    const p = await request<CursorPage<Order>>(
      '/orders?limit=20' +
        (status.value ? '&status=' + status.value : '') +
        (!reset && cursor.value ? '&cursor=' + cursor.value : ''),
    );
    items.value = reset ? p.items : [...items.value, ...p.items];
    cursor.value = p.nextCursor;
  });
}
// 从订单详情返回时重新加载第一页，带回支付、收货等最新变化。触底只追加当前条件的下一页。
onShow(() => void load(true));
onReachBottom(() => {
  if (cursor.value) void load();
});
</script>
<template>
  <view class="page"
    ><view class="section-title">我的订单</view
    ><picker
      :range="['全部', ...Object.values(orderStatusLabels)]"
      @change="
        status = Number($event.detail.value)
          ? Object.keys(orderStatusLabels)[Number($event.detail.value) - 1]
          : '';
        load(true);
      "
      >状态：{{ orderStatusLabels[status] || '全部' }}</picker
    ><view v-if="error" class="error" @click="load(true)"
      >{{ error }} · 重试</view
    ><view v-if="!busy && !items.length">暂无订单</view
    ><view
      v-for="o in items"
      :key="o.id"
      @click="go('/subpackages/order/detail?id=' + o.id)"
      ><OrderCard :order="o" /></view
    ><button v-if="cursor" @click="load()">加载更多</button></view
  >
</template>
