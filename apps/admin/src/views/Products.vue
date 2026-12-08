<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { ProductDetail, CursorPage, Sku } from '@morishop/shared';
import { api, perform } from '../api';
import { ElMessage, ElMessageBox } from 'element-plus';
const items = ref<ProductDetail[]>([]);
const cursor = ref<string | null>(null);
const categories = ref<{ id: string; name: string }[]>([]);
const open = ref(false);
const editing = ref('');
const form = ref({
  name: '',
  categoryId: '',
  tagline: '',
  description: '',
  image: '/static/product-1.png',
  status: true,
  skus: [] as Sku[],
});
const colors = ref<string[]>([]);
async function load(more = false) {
  await perform(async () => {
    const p = await api<CursorPage<ProductDetail>>(
      '/admin/products' +
        (more && cursor.value ? '?cursor=' + cursor.value : ''),
    );
    items.value = more ? [...items.value, ...p.items] : p.items;
    cursor.value = p.nextCursor;
    categories.value = await api('/admin/categories');
  });
}
onMounted(() => load());
// 把接口中的商品转成可编辑表单。打开已有商品时保留 SKU ID，使提交能更新对应规格。
function edit(p?: ProductDetail) {
  editing.value = p?.id || '';
  form.value = p
    ? {
        name: p.name,
        categoryId: p.categoryId,
        tagline: p.tagline,
        description: p.description,
        image: p.image,
        status: p.status,
        skus: p.skus.map((s) => ({ ...s, specs: { ...s.specs } })),
      }
    : {
        name: '',
        categoryId: categories.value[0]?.id || '',
        tagline: '',
        description: '',
        image: '/static/product-1.png',
        status: true,
        skus: [],
      };
  colors.value = form.value.skus.map((s) => Object.values(s.specs).join('/'));
  open.value = true;
}
function addSku() {
  form.value.skus.push({
    id: '',
    skuCode: '',
    image: '',
    specs: { 颜色: '' },
    priceCents: 100,
    stock: 0,
  });
  colors.value.push('');
}
// 表单直接用整数分维护价格。提交时把独立输入的颜色组装进 specs，有 ID 的规格更新现有记录，没有 ID 的规格交给服务端新增。
async function save() {
  await perform(async () => {
    const payload = {
      ...form.value,
      skus: form.value.skus.map((s, i) => ({
        ...s,
        ...(!s.id ? { id: undefined } : {}),
        image: s.image?.trim() || null,
        specs: { 颜色: colors.value[i] },
      })),
    };
    await api(
      '/admin/products' + (editing.value ? '/' + editing.value : ''),
      editing.value ? 'PATCH' : 'POST',
      payload,
    );
    open.value = false;
    await load();
    ElMessage.success('商品已保存');
  });
}
async function unpublish(id: string) {
  const confirmed = await ElMessageBox.confirm(
    '下架后小程序端不可再购买该商品（已有订单与 SKU 保留）。确认下架？',
    '确认下架',
    {
      type: 'warning',
      confirmButtonText: '确认下架',
      cancelButtonText: '取消',
    },
  ).catch(() => false);
  if (!confirmed) return;
  await perform(async () => {
    await api('/admin/products/' + id, 'DELETE');
    await load();
    ElMessage.success('已下架');
  });
}
</script>
<template>
  <section class="surface">
    <div class="toolbar">
      <span>商品与规格库存</span
      ><el-button type="primary" @click="edit()">新增商品</el-button>
    </div>
    <el-table :data="items"
      ><el-table-column prop="name" label="商品" /><el-table-column label="售价"
        ><template #default="{ row }"
          >¥ {{ (row.priceCents / 100).toFixed(2) }}</template
        ></el-table-column
      ><el-table-column label="库存"
        ><template #default="{ row }">{{
          row.skus.reduce((n: number, s: Sku) => n + s.stock, 0)
        }}</template></el-table-column
      ><el-table-column label="状态"
        ><template #default="{ row }">{{
          row.status ? '上架' : '下架'
        }}</template></el-table-column
      ><el-table-column label="操作"
        ><template #default="{ row }"
          ><el-button link @click="edit(row)">编辑</el-button
          ><el-button link @click="unpublish(row.id)">下架</el-button></template
        ></el-table-column
      ></el-table
    ><el-button v-if="cursor" @click="load(true)">加载更多</el-button>
  </section>
  <el-dialog v-model="open" title="商品编辑" width="760px"
    ><el-form label-width="90px"
      ><el-form-item label="名称"><el-input v-model="form.name" /></el-form-item
      ><el-form-item label="分类"
        ><el-select v-model="form.categoryId"
          ><el-option
            v-for="c in categories"
            :key="c.id"
            :label="c.name"
            :value="c.id" /></el-select></el-form-item
      ><el-form-item label="副标题"
        ><el-input v-model="form.tagline" /></el-form-item
      ><el-form-item label="图片路径"
        ><el-input v-model="form.image" /></el-form-item
      ><el-form-item label="详情"
        ><el-input v-model="form.description" type="textarea" /></el-form-item
      ><el-form-item label="上架"
        ><el-switch v-model="form.status"
      /></el-form-item>
      <div v-for="(s, i) in form.skus" :key="i" class="surface">
        <el-form-item label="SKU编码"
          ><el-input v-model="s.skuCode" /></el-form-item
        ><el-form-item label="颜色规格"
          ><el-input v-model="colors[i]"
        /></el-form-item>
        ><el-form-item label="规格图片">
          <el-input
            v-model="s.image"
            maxlength="500"
            placeholder="留空时使用商品封面"
          /> </el-form-item
        ><el-form-item label="价格（分）"
          ><el-input-number
            v-model="s.priceCents"
            :min="1"
            :precision="0" /></el-form-item
        ><el-form-item label="可售库存"
          ><el-input-number v-model="s.stock" :min="0" :precision="0"
        /></el-form-item>
      </div>
      <el-button @click="addSku">新增规格</el-button></el-form
    ><template #footer
      ><el-button @click="open = false">取消</el-button
      ><el-button type="primary" @click="save">保存</el-button></template
    ></el-dialog
  >
</template>
