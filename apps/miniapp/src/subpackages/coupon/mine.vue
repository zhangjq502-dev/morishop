<script setup lang="ts">
import { ref } from 'vue';
import { request, action } from '../../services/request';
import { onShow } from '@dcloudio/uni-app';
import type { Coupon, UserCoupon } from '@morishop/shared';
import CouponCard from '../../components/CouponCard.vue';
const coupons = ref<Coupon[]>([]);
const mine = ref<UserCoupon[]>([]);
// 我的优惠券展示当前用户已领取的记录及其状态。结算引用的是这条用户持券记录的 ID。
async function load() {
  await action(async () => {
    coupons.value = await request<Coupon[]>('/coupons/available');
    mine.value = await request<UserCoupon[]>('/coupons/mine');
  });
}
onShow(load);
</script>
<template>
  <view class="page"
    ><view class="section-title">我的优惠券</view
    ><view v-if="!mine.length">暂无优惠券</view
    ><view v-for="c in mine" :key="c.id"
      ><CouponCard :coupon="c.coupon" /><view>{{ c.status }}</view></view
    ></view
  >
</template>
