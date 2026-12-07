import { createSSRApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
// uni-app 编译后的入口会调用此工厂。先安装 Pinia，再挂载页面，页面和组件就能取得同一应用中的 Store。
export function createApp() {
  const app = createSSRApp(App);
  app.use(createPinia());
  return { app };
}
