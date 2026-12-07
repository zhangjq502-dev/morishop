<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { CursorPage } from '@morishop/shared';
import { api, perform } from '../api';
const props = defineProps<{ resource: string }>();
type Row = { id: string; [key: string]: unknown };
const rows = ref<Row[]>([]);
const cursor = ref<string | null>(null);
const open = ref(false);
const editId = ref('');
const form = ref<Record<string, string | number | boolean>>({});
// 分类、优惠券和 Banner 共用同一套管理页面。配置定义各资源需要编辑的字段，路由参数决定 API 资源和展示内容。
const configurations: Record<
  string,
  {
    key: string;
    label: string;
    type: 'text' | 'number' | 'boolean' | 'datetime';
  }[]
> = {
  categories: [
    { key: 'name', label: '分类名称', type: 'text' },
    { key: 'sort', label: '排序', type: 'number' },
    { key: 'status', label: '启用', type: 'boolean' },
  ],
  coupons: [
    { key: 'name', label: '优惠券名称', type: 'text' },
    { key: 'thresholdCents', label: '门槛（分）', type: 'number' },
    { key: 'valueCents', label: '优惠（分）', type: 'number' },
    { key: 'validFrom', label: '开始时间', type: 'datetime' },
    { key: 'validTo', label: '结束时间', type: 'datetime' },
    { key: 'totalQuantity', label: '发行数量', type: 'number' },
  ],
  banners: [
    { key: 'title', label: '标题', type: 'text' },
    { key: 'image', label: '图片路径', type: 'text' },
    { key: 'link', label: '小程序页面路径', type: 'text' },
    { key: 'sort', label: '排序', type: 'number' },
    { key: 'status', label: '启用', type: 'boolean' },
  ],
  users: [
    { key: 'nickname', label: '昵称', type: 'text' },
    { key: 'createdAt', label: '注册时间', type: 'text' },
  ],
};
const fields = computed(() => configurations[props.resource] || []);
async function load(more = false) {
  await perform(async () => {
    const data = await api<Row[] | CursorPage<Row>>(
      '/admin/' +
        props.resource +
        (more && cursor.value ? '?cursor=' + cursor.value : ''),
    );
    if (Array.isArray(data)) {
      rows.value = data;
      cursor.value = null;
    } else {
      rows.value = more ? [...rows.value, ...data.items] : data.items;
      cursor.value = data.nextCursor;
    }
  });
}
onMounted(() => load());
function edit(row?: Row) {
  editId.value = row?.id || '';
  form.value = {};
  for (const f of fields.value) {
    const v = row?.[f.key];
    form.value[f.key] =
      v === undefined
        ? f.type === 'boolean'
          ? true
          : f.type === 'number'
            ? 0
            : ''
        : (v as string | number | boolean);
  }
  open.value = true;
}
async function save() {
  await perform(async () => {
    await api(
      '/admin/' + props.resource + (editId.value ? '/' + editId.value : ''),
      editId.value ? 'PATCH' : 'POST',
      form.value,
    );
    open.value = false;
    await load();
  });
}
async function remove(id: string) {
  const confirmed = await ElMessageBox.confirm(
    '删除后不可恢复；分类下仍有商品时服务端会拒绝。确认删除？',
    '确认删除',
    {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
    },
  ).catch(() => false);
  if (!confirmed) return;
  await perform(async () => {
    await api('/admin/' + props.resource + '/' + id, 'DELETE');
    await load();
    ElMessage.success('已删除');
  });
}
</script>
<template>
  <section class="surface">
    <div class="toolbar">
      <span>{{ resource === 'users' ? '用户列表' : '内容管理' }}</span
      ><el-button v-if="resource !== 'users'" type="primary" @click="edit()"
        >新增</el-button
      >
    </div>
    <el-table :data="rows"
      ><el-table-column
        v-for="f in fields"
        :key="f.key"
        :prop="f.key"
        :label="f.label"
      /><el-table-column v-if="resource !== 'users'" label="操作"
        ><template #default="{ row }"
          ><el-button link @click="edit(row)">编辑</el-button
          ><el-button v-if="resource !== 'coupons'" link @click="remove(row.id)"
            >删除</el-button
          ></template
        ></el-table-column
      ></el-table
    ><el-button v-if="cursor" @click="load(true)">加载更多</el-button>
  </section>
  <el-dialog v-model="open" title="编辑内容"
    ><el-form label-width="130px"
      ><el-form-item v-for="f in fields" :key="f.key" :label="f.label"
        ><el-switch
          v-if="f.type === 'boolean'"
          :model-value="Boolean(form[f.key])"
          @update:model-value="form[f.key] = Boolean($event)" /><el-input-number
          v-else-if="f.type === 'number'"
          :model-value="Number(form[f.key])"
          :precision="0"
          :min="0"
          @update:model-value="form[f.key] = Number($event)" /><el-date-picker
          v-else-if="f.type === 'datetime'"
          :model-value="String(form[f.key])"
          type="datetime"
          value-format="YYYY-MM-DDTHH:mm:ss.SSS[Z]"
          @update:model-value="form[f.key] = String($event)" /><el-input
          v-else
          :model-value="String(form[f.key])"
          @update:model-value="form[f.key] = $event" /></el-form-item></el-form
    ><template #footer
      ><el-button @click="open = false">取消</el-button
      ><el-button type="primary" @click="save">保存</el-button></template
    ></el-dialog
  >
</template>
