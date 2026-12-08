<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app';
import { ref } from 'vue';
import { go, request } from '../../services/request';

const keyword = ref('');
const history = ref<string[]>(uni.getStorageSync('searchHistory') || []);
const categories = ref<{ id: string; name: string }[]>([]);

onLoad(async () => {
  try {
    categories.value = await request('/categories');
  } catch {
    // 分类入口是辅助功能，请求失败时仍可搜索或查看全部商品。
  }
});

// 历史标签和输入框共用同一套校验与去重逻辑。
function search(value = keyword.value) {
  const term = value.trim();
  if (!term) return;
  keyword.value = term;
  history.value = [
    term,
    ...history.value.filter((item) => item.trim() !== term),
  ].slice(0, 10);
  uni.setStorageSync('searchHistory', history.value);
  go('/subpackages/product/list?keyword=' + encodeURIComponent(term));
}

function clearHistory() {
  history.value = [];
  uni.removeStorageSync('searchHistory');
}

function browseCategory(id: string) {
  go('/subpackages/product/list?categoryId=' + encodeURIComponent(id));
}
</script>

<template>
  <view class="page search-page">
    <view class="search-bar">
      <view class="search-icon" aria-hidden="true" />
      <input
        v-model="keyword"
        class="search-input"
        confirm-type="search"
        :maxlength="100"
        placeholder="搜索商品名称"
        placeholder-class="search-placeholder"
        @confirm="search()"
      />
      <button
        v-if="keyword"
        class="clear-input"
        aria-label="清空关键词"
        @click="keyword = ''"
      >
        ×
      </button>
      <button
        class="search-submit"
        :class="{ 'search-submit--idle': !keyword.trim() }"
        :disabled="!keyword.trim()"
        @click="search()"
      >
        搜索
      </button>
    </view>

    <view class="history-card">
      <view class="section-header">
        <text class="search-heading">最近搜索</text>
        <button v-if="history.length" class="text-button" @click="clearHistory">
          清空历史
        </button>
      </view>
      <view v-if="history.length" class="history-tags">
        <button
          v-for="term in history"
          :key="term"
          class="history-tag"
          hover-class="history-tag--pressed"
          @click="search(term)"
        >
          {{ term }}
        </button>
      </view>
      <text v-else class="empty-history">暂无搜索记录</text>
    </view>

    <view class="browse-card">
      <view class="section-header">
        <text class="search-heading">按分类逛</text>
        <button
          class="text-button browse-all"
          @click="go('/subpackages/product/list')"
        >
          全部商品
          <view class="arrow" />
        </button>
      </view>
      <view v-if="categories.length" class="category-grid">
        <button
          v-for="category in categories"
          :key="category.id"
          class="category-link"
          hover-class="category-link--pressed"
          @click="browseCategory(category.id)"
        >
          <text class="category-name">{{ category.name }}</text>
          <view class="arrow" />
        </button>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.search-page {
  display: flex;
  flex-direction: column;
  gap: $gap;
  padding-top: 24rpx;
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  min-height: 96rpx;
  padding: 10rpx 10rpx 10rpx 24rpx;
  box-sizing: border-box;
  border: 1rpx solid #dce5de;
  border-radius: 26rpx;
  background: #fff;
}

.search-icon {
  position: relative;
  flex: 0 0 auto;
  width: 24rpx;
  height: 24rpx;
  margin-right: 4rpx;
  border: 3rpx solid $primary;
  border-radius: 50%;
  box-sizing: border-box;
}

.search-icon::after {
  position: absolute;
  right: -9rpx;
  bottom: -4rpx;
  width: 10rpx;
  height: 3rpx;
  border-radius: 2rpx;
  background: $primary;
  content: '';
  transform: rotate(45deg);
}

.search-input {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 0;
  background: transparent;
  color: $text;
  font-size: 28rpx;
}
.search-placeholder {
  color: $muted;
}

.clear-input,
.search-submit {
  flex: 0 0 auto;
  margin: 0;
}
.clear-input {
  width: 52rpx;
  padding: 0;
  background: transparent;
  color: $muted;
  font-size: 36rpx;
  line-height: 56rpx;
}
.search-submit {
  padding: 0 30rpx;
  border-radius: 18rpx;
  background: $primary;
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 72rpx;
}

.search-bar .search-submit--idle {
  background: #edf3ee;
  color: $muted;
  opacity: 1;
}

.history-card,
.browse-card {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 26rpx;
  border-radius: 24rpx;
}
.history-card {
  border: 1rpx solid #e9ebe5;
  background: #fff;
}
.browse-card {
  background: #eaf0e9;
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  min-height: 42rpx;
}
.search-heading {
  color: $text;
  font-size: 31rpx;
  font-weight: 650;
  line-height: 1.3;
}
.text-button {
  flex: 0 0 auto;
  margin: 0;
  padding: 0 4rpx;
  background: transparent;
  color: $muted;
  font-size: 24rpx;
  line-height: 48rpx;
}
.empty-history {
  color: $muted;
  font-size: 25rpx;
  line-height: 1.4;
}
.history-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.history-tag {
  max-width: 100%;
  margin: 0;
  padding: 0 22rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: $background;
  color: $primary;
  font-size: 25rpx;
  line-height: 62rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.history-tag--pressed {
  background: #edf3ee;
}
.browse-all {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: $primary;
}
.category-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
}
.category-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 0 20rpx;
  border-radius: $radius;
  background: #fff;
  color: $primary;
  font-size: 26rpx;
  line-height: 72rpx;
  text-align: left;
}
.category-link--pressed {
  background: #f7faf6;
}
.category-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.arrow {
  flex: 0 0 auto;
  width: 9rpx;
  height: 9rpx;
  margin-right: 4rpx;
  border-top: 2rpx solid $primary;
  border-right: 2rpx solid $primary;
  transform: rotate(45deg);
}
</style>
