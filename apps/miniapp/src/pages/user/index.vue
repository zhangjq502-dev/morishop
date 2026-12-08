<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import { ref } from 'vue';
import { go, action } from '../../services/request';
import { usePage } from '../../composables/usePage';
import { useUserStore } from '../../stores/user';
import { useCartStore } from '../../stores/cart';

const user = useUserStore();
const cart = useCartStore();
const { busy: loggingIn, error: loginError, run: runLogin } = usePage();
const { busy: saving, error: profileError, run: runProfileSave } = usePage();
const editing = ref(false);
const nickname = ref('');

function toggleProfileEditor() {
  if (saving.value || !user.profile) return;
  editing.value = !editing.value;
  nickname.value = user.profile.nickname;
  profileError.value = '';
}

async function saveNickname(event: Event) {
  if (saving.value) return;
  const { detail } = event as CustomEvent<{ value: { nickname?: string } }>;
  const value = detail?.value.nickname?.trim() ?? '';
  if (!value || value.length > 30) {
    profileError.value = value ? '昵称最多 30 个字' : '请输入昵称';
    return;
  }
  await runProfileSave(async () => {
    await user.saveNickname(value);
    nickname.value = user.nickname;
    uni.showToast({ title: '昵称已保存', icon: 'success' });
  });
}

// #ifdef MP-WEIXIN
async function changeAvatar(event: { detail: { avatarUrl?: string } }) {
  const path = event.detail.avatarUrl;
  if (saving.value || !path) return;
  await runProfileSave(async () => {
    const { tempFilePath } = await uni
      .compressImage({ src: path, compressedWidth: 256, quality: 75 })
      .catch(() => ({ tempFilePath: path }));
    const base64 = await new Promise<string>((resolve, reject) => {
      uni.getFileSystemManager().readFile({
        filePath: tempFilePath,
        encoding: 'base64',
        success: ({ data }) => resolve(String(data)),
        fail: () => reject(new Error('头像读取失败，请重新选择')),
      });
    });
    if (base64.length > 128 * 1024)
      throw new Error('图片仍超过 96 KB，请换一张');
    await user.saveAvatar(base64);
    uni.showToast({ title: '头像已更换', icon: 'success' });
  });
}
// #endif

// 从登录页返回时页面实例可能已经存在。每次显示时同步用户资料，登录、返回和登出后的界面才会跟上会话状态。
onShow(() => {
  // 统一入口同步资料，购物车角标也在这里刷新
  void action(async () => {
    await user.syncProfile();
    await cart.load();
  });
});

async function login() {
  if (loggingIn.value || user.loggedIn) return;
  const profile = await runLogin(() => user.loginWithWechat());
  if (profile) void action(() => cart.load(true));
}

function logout() {
  if (saving.value) return;
  editing.value = false;
  void action(async () => {
    await user.logout();
    cart.items = [];
    cart.selected = [];
    cart.syncBadge();
  });
}

const services = [
  {
    label: '收货地址',
    icon: '/static/user-address.png',
    url: '/subpackages/address/list',
  },
  {
    label: '领券中心',
    icon: '/static/user-coupon.png',
    url: '/subpackages/coupon/center',
  },
  {
    label: '我的优惠券',
    icon: '/static/user-coupon-wallet.png',
    url: '/subpackages/coupon/mine',
  },
];
</script>

<template>
  <view class="page account-page">
    <view class="profile-card">
      <view class="avatar">
        <image
          v-if="user.profile?.avatarUrl"
          class="avatar-photo"
          :src="user.profile.avatarUrl"
          mode="aspectFill"
        />
        <image
          v-else
          class="avatar-icon"
          src="/static/tab-user-active.png"
          mode="aspectFit"
        />
      </view>
      <view class="profile-main">
        <text class="profile-name">{{
          user.loggedIn ? user.nickname : '欢迎来到森选'
        }}</text>
        <text v-if="!user.loggedIn" class="profile-hint"
          >登录后查看订单与优惠券</text
        >
      </view>
      <button
        v-if="user.profile"
        class="edit-profile"
        :disabled="saving"
        @click="toggleProfileEditor"
      >
        {{ editing ? '收起' : '编辑资料' }}
      </button>
    </view>

    <view v-if="editing && user.profile" class="profile-form">
      <!-- #ifdef MP-WEIXIN -->
      <button
        class="choose-avatar"
        open-type="chooseAvatar"
        :disabled="saving"
        @chooseavatar="changeAvatar"
      >
        更换头像
        <view class="chevron" />
      </button>
      <!-- #endif -->
      <form class="nickname-form" @submit="saveNickname">
        <view class="nickname-field">
          <label for="profile-nickname">昵称</label>
          <input
            id="profile-nickname"
            name="nickname"
            :value="nickname"
            type="nickname"
            placeholder="请输入昵称"
            :disabled="saving"
            :maxlength="30"
          />
        </view>
        <button class="save-profile" :disabled="saving" form-type="submit">
          保存昵称
        </button>
      </form>
      <view v-if="profileError" class="error">{{ profileError }}</view>
    </view>

    <button
      v-if="!user.loggedIn"
      class="login-button"
      :loading="loggingIn"
      :disabled="loggingIn"
      @click="login"
    >
      微信登录
    </button>
    <view v-if="!user.loggedIn && loginError" class="error">{{
      loginError
    }}</view>

    <button
      class="account-link order-link"
      hover-class="account-link--pressed"
      @click="go('/subpackages/order/list')"
    >
      <view class="link-icon">
        <image src="/static/user-order.png" mode="aspectFit" />
      </view>
      <text class="link-label">我的订单</text>
      <text class="order-action">查看全部</text>
      <view class="chevron" />
    </button>

    <view class="service-card">
      <button
        v-for="item in services"
        :key="item.url"
        class="account-link"
        hover-class="account-link--pressed"
        @click="go(item.url)"
      >
        <view class="link-icon">
          <image :src="item.icon" mode="aspectFit" />
        </view>
        <text class="link-label">{{ item.label }}</text>
        <view class="chevron" />
      </button>
    </view>

    <button v-if="user.loggedIn" class="logout-button" @click="logout">
      退出登录
    </button>
  </view>
</template>

<style scoped lang="scss">
.account-page {
  display: flex;
  flex-direction: column;
  gap: $gap;
}
.profile-card {
  display: flex;
  align-items: center;
  gap: 28rpx;
  min-height: 176rpx;
  box-sizing: border-box;
  padding: 36rpx;
  border-radius: 24rpx;
  background: linear-gradient(120deg, $primary, #356257);
  color: #fff;
}
.avatar {
  display: flex;
  flex: 0 0 92rpx;
  align-items: center;
  justify-content: center;
  width: 92rpx;
  height: 92rpx;
  overflow: hidden;
  border-radius: 50%;
  background: #e6eee7;
}
.avatar-photo {
  width: 100%;
  height: 100%;
}
.avatar-icon {
  width: 56rpx;
  height: 56rpx;
}
.profile-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10rpx;
  min-width: 0;
}
.profile-name {
  font-size: 38rpx;
  font-weight: 650;
  line-height: 1.25;
  word-break: break-word;
}
.profile-hint {
  color: #e1ede6;
  font-size: 24rpx;
}
.edit-profile {
  flex: 0 0 auto;
  margin: 0;
  padding: 12rpx 20rpx;
  border-radius: $radius;
  background: #ffffff24;
  color: #fff;
  font-size: 24rpx;
}
.profile-form {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 22rpx 28rpx 28rpx;
  border-radius: 24rpx;
  background: #fff;
}
.choose-avatar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  margin: 0;
  padding: 10rpx 0 20rpx;
  border-radius: 0;
  border-bottom: 1rpx solid #eef0eb;
  background: transparent;
  color: $text;
  font-size: 28rpx;
}
.nickname-form {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.nickname-field {
  display: flex;
  align-items: center;
  gap: 24rpx;
  min-height: 68rpx;
  font-size: 28rpx;
}
.nickname-field input {
  flex: 1;
  min-width: 0;
}
.save-profile {
  width: 100%;
  margin: 0;
  border-radius: $radius;
}
.login-button,
.logout-button {
  width: 100%;
  margin: 0;
  border-radius: $radius;
}
.account-link {
  display: flex;
  align-items: center;
  gap: 22rpx;
  width: 100%;
  min-height: 108rpx;
  margin: 0;
  padding: 18rpx 28rpx;
  border-radius: 0;
  box-sizing: border-box;
  background: white;
  color: $text;
  font-size: 29rpx;
  line-height: 1.4;
  text-align: left;
}
.account-link--pressed {
  background: #f1f5f0;
}
.order-link {
  min-height: 124rpx;
  border-radius: 24rpx;
}
.order-link .link-label {
  font-weight: 650;
}
.order-action {
  color: $muted;
  font-size: 24rpx;
}
.link-label {
  flex: 1;
  min-width: 0;
}
.link-icon {
  display: flex;
  flex: 0 0 56rpx;
  align-items: center;
  justify-content: center;
  width: 56rpx;
  height: 56rpx;
  border-radius: $radius;
  background: #edf3ee;
}
.link-icon image {
  width: 34rpx;
  height: 34rpx;
}
.chevron {
  width: 12rpx;
  height: 12rpx;
  margin-right: 4rpx;
  border-top: 2rpx solid $muted;
  border-right: 2rpx solid $muted;
  transform: rotate(45deg);
}
.service-card {
  overflow: hidden;
  border-radius: 24rpx;
  background: white;
}
.service-card .account-link + .account-link {
  border-top: 1rpx solid #eef0eb;
}
.logout-button {
  color: $muted;
  background: transparent;
  font-size: 26rpx;
}
</style>
