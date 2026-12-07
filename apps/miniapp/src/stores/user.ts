import { defineStore } from 'pinia';
import { request } from '../services/request';

export interface Profile {
  id: string;
  nickname: string;
}

/**
 * 登录态与用户资料。token 落本地存储，服务端保存会话并可吊销；
 * 页面不再各自 getStorageSync('token')，统一从这里读。
 */
export const useUserStore = defineStore('user', {
  state: () => ({
    token: (uni.getStorageSync('token') as string) || '',
    profile: null as Profile | null,
  }),
  getters: {
    loggedIn: (s) => Boolean(s.token),
    nickname: (s) => s.profile?.nickname || '未登录',
  },
  actions: {
    // 登录后同步写入 Pinia 和本地存储。页面可以读取响应式状态，请求层和应用重启后的初始化则可以读取本地凭证。
    setToken(token: string) {
      this.token = token;
      uni.setStorageSync('token', token);
    },
    /** 页面 onShow 调用：用同一个入口保持资料同步 */
    async syncProfile() {
      if (!this.token) {
        this.profile = null;
        return null;
      }
      const profile = await request<Profile>('/me');
      this.profile = profile;
      return profile;
    },
    async logout() {
      try {
        await request('/auth/logout', 'POST');
      } finally {
        this.token = '';
        this.profile = null;
        uni.removeStorageSync('token');
      }
    },
  },
});
