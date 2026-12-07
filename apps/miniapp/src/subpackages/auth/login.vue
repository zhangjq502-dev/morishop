<script setup lang="ts">
import { request, action } from '../../services/request';
import { useUserStore } from '../../stores/user';
import { useCartStore } from '../../stores/cart';

// 开发构建且显式打开 VITE_ENABLE_MOCK 时，登录按钮走演示分支。API 还会再次核验运行环境。
const mock = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCK === 'true';
const user = useUserStore();
const cart = useCartStore();

// 真实登录先调用 uni.login 取得一次性 code，再换取应用会话。演示分支使用本机配置的 mockId，默认共用 demo-user，两种流程最后都保存业务 Token。
async function login() {
  await action(async () => {
    let code = 'mock';
    if (!mock) {
      const result = await uni.login({ provider: 'weixin' });
      code = result.code;
    }
    const v = await request<{ token: string }>('/auth/wechat/login', 'POST', {
      code,
      ...(mock
        ? { mockId: String(uni.getStorageSync('mockId') || 'demo-user') }
        : {}),
    });
    // 先落 token，再同步资料与购物车，页面不用各自读缓存
    user.setToken(v.token);
    await user.syncProfile();
    await cart.load(true);
    uni.navigateBack();
  });
}
</script>

<template>
  <view class="page">
    <view class="section-title">欢迎来到森选</view>
    <view class="panel">登录后管理购物车、地址和订单</view>
    <button @click="login">{{ mock ? '开发演示登录' : '微信登录' }}</button>
  </view>
</template>
