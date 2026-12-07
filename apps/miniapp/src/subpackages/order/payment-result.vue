<script setup lang="ts">
import { ref } from 'vue';
import { request, go, action } from '../../services/request';
import { onLoad } from '@dcloudio/uni-app';
const status = ref('查询中');
const orderId = ref('');
// 从订单 ID 查询服务端支付记录。展示文案从返回状态得出，避免把页面跳转误当成付款成功。
async function load() {
  await action(async () => {
    const p = await request<{ paymentStatus: string }>(
      '/orders/' + orderId.value + '/payment-status',
    );
    status.value =
      p.paymentStatus === 'PAID'
        ? '支付成功'
        : p.paymentStatus === 'PENDING'
          ? '尚未支付'
          : p.paymentStatus;
  });
}
onLoad((q) => {
  orderId.value = q?.id || '';
  void load();
});
</script>
<template>
  <view class="page"
    ><view class="section-title">{{ status }}</view
    ><view class="panel">结果来自服务端订单查询</view
    ><button @click="load">刷新支付状态</button
    ><button @click="go('/subpackages/order/detail?id=' + orderId)">
      查看订单
    </button></view
  >
</template>
