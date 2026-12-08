import { defineStore } from 'pinia';
import { request } from '../services/request';

export interface Profile {
  id: string;
  nickname: string;
  avatarUrl: string | null;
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
    async loginWithWechat() {
      let code: string | undefined;
      try {
        const result = await uni.login({ provider: 'weixin' });
        code = result.code;
      } catch {
        throw new Error('微信授权失败，请重试');
      }
      if (!code) throw new Error('微信未返回登录凭证，请重试');

      // 使用微信临时 code 向业务服务端换会话，并同步本地登录状态。
      const session = await request<{ token: string; user: Profile }>(
        '/auth/wechat/login',
        'POST',
        { code },
      );
      this.setToken(session.token);
      this.profile = session.user;
      return session.user;
    },
    /** 页面 onShow 调用：用同一个入口保持资料同步 */
    async syncProfile() {
      if (!this.token) {
        this.profile = null;
        return null;
      }
      const token = this.token;
      const previous = this.profile;
      try {
        const profile = await request<Profile>('/me');
        // 避免请求期间完成的资料编辑被旧结果覆盖。
        if (this.token === token && this.profile === previous)
          this.profile = profile;
        return profile;
      } catch (error) {
        if (!uni.getStorageSync('token')) {
          this.token = '';
          this.profile = null;
        }
        throw error;
      }
    },
    async saveNickname(nickname: string) {
      const token = this.token;
      const update = await request<Pick<Profile, 'nickname'>>('/me', 'PATCH', {
        nickname,
      });
      if (this.token === token && this.profile)
        this.profile = { ...this.profile, ...update };
    },
    async saveAvatar(base64: string) {
      const token = this.token;
      const update = await request<Pick<Profile, 'avatarUrl'>>(
        '/me/avatar',
        'PATCH',
        { base64 },
      );
      if (this.token === token && this.profile)
        this.profile = { ...this.profile, ...update };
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
