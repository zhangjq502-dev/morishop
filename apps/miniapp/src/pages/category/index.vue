<script setup lang="ts">
import { computed } from 'vue';
import PageHeader from '../../components/PageHeader.vue';
import ProductCard from '../../components/ProductCard.vue';
import ContentState from '../../components/ContentState.vue';
import { request, go } from '../../services/request';
import { onMounted, ref } from 'vue';
const categories = ref<{ id: string; name: string }[]>([]);
// 分类页进入时加载分类数据。首页带来的分类 ID 放在共享 Store 中，由分类页用于筛选当前展示的商品。
onMounted(async () => {
  try {
    categories.value = await request('/categories');
  } catch {
    uni.showToast({ title: '分类加载失败', icon: 'none' });
  }
});
import { useCatalogStore } from '../../stores/catalog';
import { useCatalog } from '../../composables/useCatalog';
const store = useCatalogStore();
const { products, loading, error, load } = useCatalog();
const filtered = computed(() =>
  products.value.filter((p) => p.categoryId === store.categoryId),
);
</script>
<template>
  <view class="page"
    ><PageHeader /><button
      @click="go('/subpackages/product/list?categoryId=' + store.categoryId)"
    >
      查看分类全部商品</button
    ><view class="tabs"
      ><button
        v-for="c in categories"
        :key="c.id"
        :class="{ active: store.categoryId === c.id }"
        @click="store.categoryId = c.id"
      >
        {{ c.name }}
      </button></view
    ><ContentState v-if="loading" message="正在加载…" /><ContentState
      v-else-if="error"
      :message="error"
      retry
      @retry="load" /><ContentState
      v-else-if="!filtered.length"
      message="该分类即将上新" /><view v-else class="grid"
      ><ProductCard v-for="p in filtered" :key="p.id" :product="p" /></view
  ></view>
</template>
<style scoped lang="scss">
.tabs {
  display: flex;
  gap: 12rpx;
  margin-bottom: 32rpx;
}
.tabs button {
  font-size: 24rpx;
  flex: 1;
  padding: 0;
  color: $muted;
  background: white;
}
.tabs .active {
  background: $primary;
  color: white;
}
</style>
