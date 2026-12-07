<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import type { Order } from '@morishop/shared';
import { request, go, action } from '../../services/request';
import { usePage } from '../../composables/usePage';
import { useCountdown } from '../../composables/useCountdown';
import OrderCard from '../../components/OrderCard.vue';

const { busy, error, run } = usePage();
const orderId = ref('');
const order = ref<Order>();
const mock = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCK === 'true';

const pendingPayment = computed(
  () => order.value?.status === 'PENDING_PAYMENT',
);

// 到期时间以服务端 expireAt 为准，到点后回查一次，让服务端给出最终状态
const { text: countdown, start: startCountdown } = useCountdown(
  () => (pendingPayment.value ? order.value?.expireAt : undefined),
  () => void load(),
);

onLoad((q) => (orderId.value = q?.id || ''));

// 详情记录可能被支付、取消、超时任务或后台发货更新。每次显示时跳过已存的 GET 结果缓存，拿到待支付状态后才启动倒计时。
async function load() {
  const result = await run(() =>
    request<Order>(
      '/orders/' + orderId.value,
      'GET',
      undefined,
      {},
      { force: true },
    ),
  );
  if (result) {
    order.value = result;
    if (result.status === 'PENDING_PAYMENT') startCountdown();
  }
}

onShow(() => void load());

async function change(op: string) {
  await action(async () => {
    await request('/orders/' + orderId.value + '/' + op, 'POST');
    await load();
  });
}

// 先走开发环境的模拟支付接口。结果页随后拿订单 ID 查询支付状态，展示以服务端记录为准。
async function pay(result: string) {
  await run(async () => {
    await request('/payments/mock/confirm', 'POST', {
      orderId: orderId.value,
      result,
    });
  });
  go('/subpackages/order/payment-result?id=' + orderId.value);
}
</script>

<template>
  <view class="page">
    <view v-if="error" class="error" @click="load">{{ error }} · 重试</view>
    <view v-if="order">
      <OrderCard :order="order" />
      <view class="panel">
        {{ order.receiverSnapshot.receiver }} {{ order.receiverSnapshot.phone }}
        <view
          >{{ order.receiverSnapshot.region }}
          {{ order.receiverSnapshot.detail }}</view
        >
      </view>
      <view v-if="order.shipment" class="panel">
        物流：{{ order.shipment.carrier }} {{ order.shipment.trackingNo }}
      </view>
      <view v-if="pendingPayment">
        <view class="panel countdown">
          <text class="muted">剩 {{ countdown }} 自动关闭</text>
          <text class="muted">模拟支付仅开发构建可用</text>
        </view>
        <button v-if="mock" :disabled="busy" @click="pay('success')">
          模拟支付成功
        </button>
        <button v-if="mock" :disabled="busy" @click="pay('failure')">
          模拟支付失败
        </button>
        <button v-if="mock" :disabled="busy" @click="pay('cancel')">
          模拟取消支付
        </button>
        <button @click="change('cancel')">取消订单</button>
      </view>
      <button v-if="order.status === 'SHIPPED'" @click="change('receive')">
        确认收货
      </button>
      <button
        v-if="order.payment?.status === 'PAID' && !order.refund"
        @click="go('/subpackages/refund/apply?orderId=' + order.id)"
      >
        申请售后
      </button>
      <button
        v-if="order.refund"
        @click="go('/subpackages/refund/detail?id=' + order.refund.id)"
      >
        查看售后
      </button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.countdown {
  display: flex;
  justify-content: space-between;
}
</style>
