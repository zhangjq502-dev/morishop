<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import type { ProductDetail, CursorPage } from '@morishop/shared';
import { request } from '../../services/request';
import { usePagedList } from '../../composables/usePagedList';
import ProductCard from '../../components/ProductCard.vue';
import VirtualGrid from '../../components/VirtualGrid.vue';
import SkeletonGrid from '../../components/SkeletonGrid.vue';

const keyword = ref('');
const categoryId = ref('');
const sort = ref<'default' | 'priceAsc' | 'priceDesc'>('default');
const categories = ref<{ id: string; name: string }[]>([]);
const firstLoaded = ref(false);

const sortLabels = ['综合', '价格升序', '价格降序'];
const sortValues: ('default' | 'priceAsc' | 'priceDesc')[] = [
  'default',
  'priceAsc',
  'priceDesc',
];

// 虚拟列表需要一个确定高度的滚动视口：屏高减去顶部工具栏占用
const sys = uni.getSystemInfoSync();
const ratio = sys.windowWidth / 750;
const viewportHeight = Math.max(
  240,
  sys.windowHeight - Math.round(300 * ratio),
);

// 把关键词、分类、排序和服务端返回的游标放进同一条查询。切换条件后从第一页重新请求，触底时才继续使用游标。
function buildQuery(cursor: string | null) {
  return (
    '/products?keyword=' +
    encodeURIComponent(keyword.value) +
    '&sort=' +
    sort.value +
    (categoryId.value
      ? '&categoryId=' + encodeURIComponent(categoryId.value)
      : '') +
    (cursor ? '&cursor=' + encodeURIComponent(cursor) : '')
  );
}

const { items, loading, finished, error, reset, more } =
  usePagedList<ProductDetail>(async (cursor) => {
    const page = await request<CursorPage<ProductDetail>>(
      buildQuery(cursor),
      'GET',
      undefined,
      {},
      { ttl: 10_000 },
    );
    firstLoaded.value = true;
    return page;
  });

async function reload() {
  firstLoaded.value = false;
  await reset();
}

async function loadCategories() {
  try {
    categories.value =
      await request<{ id: string; name: string }[]>('/categories');
  } catch {
    categories.value = [];
  }
}

onLoad((q) => {
  const incomingKeyword = q?.keyword || '';
  // 微信路由参数保留了上个页面写入的编码，先解码再构造 API 查询。
  try {
    keyword.value = decodeURIComponent(incomingKeyword);
  } catch {
    keyword.value = incomingKeyword;
  }
  categoryId.value = q?.categoryId || '';
  void loadCategories();
  void reload();
});

function pickCategory(index: number) {
  categoryId.value = index === 0 ? '' : categories.value[index - 1].id;
  void reload();
}

function pickSort(index: number) {
  sort.value = sortValues[index];
  void reload();
}
</script>

<template>
  <view class="page">
    <view class="toolbar">
      <input
        v-model="keyword"
        placeholder="搜索生活好物"
        confirm-type="search"
        @confirm="reload"
      />
      <button @click="reload">搜索</button>
    </view>
    <view class="filters">
      <picker
        :range="['全部分类', ...categories.map((c) => c.name)]"
        @change="pickCategory(Number($event.detail.value))"
      >
        <view class="chip">
          {{ categories.find((c) => c.id === categoryId)?.name || '全部分类' }}
        </view>
      </picker>
      <picker
        :range="sortLabels"
        @change="pickSort(Number($event.detail.value))"
      >
        <view class="chip">{{ sortLabels[sortValues.indexOf(sort)] }}</view>
      </picker>
    </view>

    <view v-if="error" class="error" @click="reload"
      >{{ error }} · 点击重试</view
    >
    <SkeletonGrid v-else-if="!firstLoaded" :count="4" />
    <VirtualGrid
      v-else
      :items="items"
      :item-height="540"
      :height="viewportHeight"
      :loading="loading"
      :finished="finished"
      empty-text="暂无匹配商品"
      @loadmore="more"
    >
      <template #default="{ item }">
        <ProductCard :product="item" />
      </template>
    </VirtualGrid>
  </view>
</template>

<style scoped lang="scss">
.toolbar {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.toolbar input {
  flex: 1;
}
.toolbar button {
  margin: 20rpx 0;
  padding: 0 28rpx;
  font-size: 26rpx;
}
.filters {
  display: flex;
  gap: 16rpx;
  margin-bottom: 16rpx;
}
.chip {
  background: #e8ece5;
  color: $primary;
  border-radius: 999rpx;
  padding: 12rpx 28rpx;
  font-size: 24rpx;
}
</style>
