<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, perform } from '../api';
import { useAuth } from '../stores/auth';
const username = ref('admin');
const password = ref('');
const busy = ref(false);
const router = useRouter();
const auth = useAuth();
// 后台登录从管理员接口获得业务 Token，保存后再跳转到工作台，路由和后续请求都用这份凭证。
async function login() {
  busy.value = true;
  await perform(async () => {
    const v = await api<{ token: string }>('/auth/admin/login', 'POST', {
      username: username.value,
      password: password.value,
    });
    auth.setToken(v.token);
    await router.push('/');
  });
  busy.value = false;
}
</script>
<template>
  <form class="login" @submit.prevent="login">
    <h1>MORI / 森选</h1>
    <p>登录商家工作空间</p>
    <el-form label-position="top"
      ><el-form-item label="账号"
        ><el-input v-model="username" autocomplete="username" /></el-form-item
      ><el-form-item label="密码"
        ><el-input
          v-model="password"
          type="password"
          show-password
          autocomplete="current-password" /></el-form-item
      ><el-button native-type="submit" type="primary" :loading="busy"
        >登录</el-button
      ></el-form
    >
  </form>
</template>
