<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { HomeFeed } from '@morishop/shared';
import PageHeader from '../../components/PageHeader.vue';
import ProductCard from '../../components/ProductCard.vue';
import ContentState from '../../components/ContentState.vue';
import SkeletonGrid from '../../components/SkeletonGrid.vue';
import { request, go } from '../../services/request';
import { usePage } from '../../composables/usePage';
import { useCatalogStore } from '../../stores/catalog';

const { busy, error, run } = usePage();
const store = useCatalogStore();
const feed = ref<HomeFeed>();

/** 首屏只发一次聚合请求：分类 + Banner + 首批商品 */
async function load() {
  const data = await run(() =>
    request<HomeFeed>('/home', 'GET', undefined, {}, { ttl: 60_000 }),
  );
  if (data) feed.value = data;
}

onMounted(load);

// 分类是底部 Tab，先在 Pinia 保存选中的分类 ID，再使用 switchTab。分类页由此读到用户从首页选中的入口。
function openCategory(id: string) {
  store.categoryId = id;
  uni.switchTab({ url: '/pages/category/index' });
}

function viewAll() {
  go('/subpackages/product/list');
}
</script>

<template>
  <view class="page">
    <PageHeader />
    <button @click="go('/subpackages/search/index')">搜索生活好物</button>

    <view
      v-for="b in feed?.banners || []"
      :key="b.id"
      class="panel"
      @click="go(b.link)"
    >
      {{ b.title }} →
    </view>

    <view class="banner">
      <text class="eyebrow">THE SLOW LIVING EDIT</text>
      <text class="headline">生活有序， 美好自然发生。</text>
      <text class="subtitle">森选日常 · 把用心藏进每件小物</text>
      <button class="explore" @click="openCategory('home')">探索好物 →</button>
    </view>

    <view class="categories">
      <button
        v-for="item in feed?.categories || []"
        :key="item.id"
        @click="openCategory(item.id)"
      >
        {{ item.name }}
      </button>
    </view>

    <view class="section-title">
      本周森选 <text class="small">SELECTED FOR YOU</text>
    </view>

    <ContentState v-if="error" :message="error" retry @retry="load" />
    <SkeletonGrid v-else-if="busy && !feed" :count="4" />
    <ContentState
      v-else-if="feed && !feed.products.items.length"
      message="好物正在上新"
    />
    <view v-else-if="feed" class="grid">
      <ProductCard v-for="p in feed.products.items" :key="p.id" :product="p" />
    </view>
    <button v-if="feed?.products.nextCursor" @click="viewAll">
      查看全部商品
    </button>

    <view class="footer">精心挑选 · 简单生活</view>
  </view>
</template>

<style scoped lang="scss">
.banner {
  padding: 48rpx 36rpx;
  background: $primary;
  border-radius: $radius;
  color: #fff;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}
.eyebrow {
  color: $accent;
  font-size: 20rpx;
  letter-spacing: 3rpx;
}
.headline {
  font-size: 52rpx;
  line-height: 1.5;
  white-space: pre-line;
}
.subtitle {
  font-size: 23rpx;
  color: #dce6df;
}
.explore {
  margin: 12rpx 0 0;
  align-self: flex-start;
  background: $accent;
  color: $primary;
  font-size: 24rpx;
  padding: 0 28rpx;
}
.categories {
  display: flex;
  gap: 16rpx;
  margin-top: 28rpx;
}
.categories button {
  font-size: 24rpx;
  background: #e8ece5;
  color: $primary;
  flex: 1;
  padding: 0;
}
.small {
  font-size: 18rpx;
  color: $muted;
  margin-left: 12rpx;
}
.footer {
  text-align: center;
  color: $muted;
  font-size: 22rpx;
  padding-top: 48rpx;
}
</style>
