<script setup lang="ts">
import { usePage } from '../../composables/usePage';
import { useUserStore } from '../../stores/user';

const user = useUserStore();
const { busy, error, run } = usePage();

async function login() {
  if (busy.value) return;
  const profile = await run(() => user.loginWithWechat());
  if (!profile) return;

  uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/user/index' }) });
}
</script>

<template>
  <view class="page">
    <view class="section-title">欢迎来到森选</view>
    <view class="panel">登录后管理购物车、地址和订单</view>
    <view v-if="error" class="error">{{ error }}</view>
    <button :loading="busy" :disabled="busy" @click="login">微信登录</button>
  </view>
</template>
