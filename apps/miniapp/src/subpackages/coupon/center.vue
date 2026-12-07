<script setup lang="ts">
import { ref } from 'vue';
import { request, action } from '../../services/request';
import { onShow } from '@dcloudio/uni-app';
import type { Coupon, UserCoupon } from '@morishop/shared';
import CouponCard from '../../components/CouponCard.vue';
const coupons = ref<Coupon[]>([]);
const mine = ref<UserCoupon[]>([]);
async function load() {
  await action(async () => {
    coupons.value = await request<Coupon[]>('/coupons/available');
    mine.value = await request<UserCoupon[]>('/coupons/mine');
  });
}
onShow(load);
// 提交的是券模板 ID。服务端校验有效期和剩余数量，成功后刷新列表，方便看到已领取状态。
async function claim(id: string) {
  await action(async () => {
    await request('/coupons/' + id + '/claim', 'POST');
    await load();
    uni.showToast({ title: '领取成功' });
  });
}
</script>
<template>
  <view class="page"
    ><view class="section-title">领券中心</view
    ><view v-if="!coupons.length">暂无可领取优惠券</view
    ><view v-for="c in coupons" :key="c.id"
      ><CouponCard :coupon="c" /><button
        :disabled="mine.some((m) => m.coupon.id === c.id)"
        @click="claim(c.id)"
      >
        {{ mine.some((m) => m.coupon.id === c.id) ? '已领取' : '立即领取' }}
      </button></view
    ></view
  >
</template>
