import { defineStore } from 'pinia';
export const useAuth = defineStore('auth', {
  state: () => ({ token: sessionStorage.getItem('adminToken') || '' }),
  actions: {
    setToken(value: string) {
      this.token = value;
      sessionStorage.setItem('adminToken', value);
    },
  },
});
