<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { menus } from './router';
import { useAuth } from './stores/auth';
import { api, perform } from './api';
const route = useRoute();
const router = useRouter();
const auth = useAuth();
async function logout() {
  await perform(async () => {
    await api('/auth/logout', 'POST');
    auth.setToken('');
    await router.push('/login');
  });
}
</script>
<template>
  <router-view v-if="route.path === '/login'" />
  <div v-else class="layout">
    <aside>
      <div class="brand">MORI / 森选<small>商家工作空间</small></div>
      <router-link v-for="m in menus" :key="m[0]" :to="m[0]">{{
        m[1]
      }}</router-link
      ><el-button @click="logout">退出登录</el-button>
    </aside>
    <main>
      <header>
        <span>{{ menus.find((m) => m[0] === route.path)?.[1] }}</span
        ><small>单商户 · 演示商城</small>
      </header>
      <router-view :key="route.path" />
    </main>
  </div>
</template>
