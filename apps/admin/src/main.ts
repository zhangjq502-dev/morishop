import { createApp } from 'vue';
import { createPinia } from 'pinia';
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElDialog,
  ElSwitch,
  ElAlert,
  ElDatePicker,
} from 'element-plus';
import 'element-plus/dist/index.css';
import './style.css';
import App from './App.vue';
import { router } from './router';
const app = createApp(App).use(createPinia()).use(router);
for (const component of [
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElDialog,
  ElSwitch,
  ElAlert,
  ElDatePicker,
])
  app.use(component);
app.mount('#app');
