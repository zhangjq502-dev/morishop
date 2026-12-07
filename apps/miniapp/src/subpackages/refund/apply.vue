<script setup lang="ts">
import { ref } from 'vue';
import { request, action } from '../../services/request';
import { onLoad } from '@dcloudio/uni-app';
const orderId = ref('');
const reason = ref('');
onLoad((q) => (orderId.value = q?.orderId || ''));
// 提交当前订单 ID 和申请原因。退款金额及订单是否满足售后条件由服务端确认。
async function submit() {
  await action(async () => {
    const r = await request<{ id: string }>('/refunds', 'POST', {
      orderId: orderId.value,
      reason: reason.value,
    });
    uni.redirectTo({ url: '/subpackages/refund/detail?id=' + r.id });
  });
}
</script>
<template>
  <view class="page"
    ><view class="section-title">申请售后</view
    ><view class="panel"
      >MVP 支持整单演示退款；已发货退货由人工处理，不执行真实资金退款。</view
    ><textarea
      v-model="reason"
      maxlength="500"
      placeholder="请描述售后原因（至少2字）"
    /><button :disabled="reason.length < 2" @click="submit">
      提交申请
    </button></view
  >
</template>
