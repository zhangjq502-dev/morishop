<script setup lang="ts">
import { ref } from 'vue';
import { request, action } from '../../services/request';
import { onLoad } from '@dcloudio/uni-app';
import type { Refund } from '@morishop/shared';
const refund = ref<Refund>();
const refundId = ref('');
// 通过路由传入的售后 ID 查询进度。查询接口会检查这条售后记录的订单是否属于当前登录用户。
async function load() {
  await action(async () => {
    refund.value = await request<Refund>('/refunds/' + refundId.value);
  });
}
onLoad((q) => {
  refundId.value = q?.id || '';
  void load();
});
</script>
<template>
  <view class="page"
    ><view class="section-title">售后详情</view
    ><view v-if="refund" class="panel"
      ><view>状态：{{ refund.status }}</view
      ><view>原因：{{ refund.reason }}</view
      ><view>金额：¥ {{ refund.amountCents / 100 }}</view></view
    ><button @click="load">刷新进度</button></view
  >
</template>
