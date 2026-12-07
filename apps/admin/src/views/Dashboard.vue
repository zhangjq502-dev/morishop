<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api, perform } from '../api';
const stats = ref<Record<string, number>>({});
const labels: Record<string, string> = {
  users: '用户总数',
  products: '商品总数',
  orders: '订单总数',
  pendingShipment: '待发货',
};
// 进入工作台后请求后台统计接口，再按本页维护的标签显示各项计数。
onMounted(() =>
  perform(async () => {
    stats.value = await api('/admin/dashboard');
  }),
);
</script>
<template>
  <div class="stats">
    <div v-for="(label, key) in labels" :key="key" class="stat">
      {{ label }}<strong>{{ stats[key] ?? '—' }}</strong>
    </div>
  </div>
  <section class="surface" style="margin-top: 28px">
    <h2>把自然，带回生活。</h2>
    <p>从商品上架到订单发货，在这里管理每个用心的细节。</p>
    <p>模拟支付与退款仅用于演示，不发生真实资金交易。</p>
  </section>
</template>
