<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import { go, action } from '../../services/request';
import { useUserStore } from '../../stores/user';
import { useCartStore } from '../../stores/cart';

const user = useUserStore();
const cart = useCartStore();

// 从登录页返回时页面实例可能已经存在。每次显示时同步用户资料，登录、返回和登出后的界面才会跟上会话状态。
onShow(() => {
  // 统一入口同步资料，购物车角标也在这里刷新
  void action(async () => {
    await user.syncProfile();
    await cart.load();
  });
});

function logout() {
  void action(async () => {
    await user.logout();
    cart.items = [];
    cart.selected = [];
    cart.syncBadge();
  });
}
</script>

<template>
  <view class="page">
    <view class="section-title">{{ user.nickname }}</view>
    <button v-if="!user.loggedIn" @click="go('/subpackages/auth/login')">
      微信登录
    </button>
    <button @click="go('/subpackages/order/list')">我的订单</button>
    <button @click="go('/subpackages/address/list')">收货地址</button>
    <button @click="go('/subpackages/coupon/center')">领券中心</button>
    <button @click="go('/subpackages/coupon/mine')">我的优惠券</button>
    <button v-if="user.loggedIn" @click="logout">退出登录</button>
  </view>
</template>
