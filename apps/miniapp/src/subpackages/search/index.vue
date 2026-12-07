<script setup lang="ts">
import { ref } from 'vue';
import { go } from '../../services/request';
const keyword = ref('');
const history = ref<string[]>(uni.getStorageSync('searchHistory') || []);
// 搜索页记录本机搜索历史，选中历史词和主动输入复用同一个入口。商品列表从跳转参数里读取关键词进行查询。
function search(v = keyword.value) {
  if (!v.trim()) return;
  history.value = [v, ...history.value.filter((s) => s !== v)].slice(0, 10);
  uni.setStorageSync('searchHistory', history.value);
  go('/subpackages/product/list?keyword=' + encodeURIComponent(v));
}
function clearHistory() {
  history.value = [];
  uni.removeStorageSync('searchHistory');
}
</script>
<template>
  <view class="page"
    ><input
      v-model="keyword"
      placeholder="搜索商品"
      @confirm="search()"
    /><button @click="search()">搜索</button
    ><view class="section-title">搜索历史</view
    ><view v-if="!history.length">暂无搜索记录</view
    ><button v-for="h in history" :key="h" @click="search(h)">{{ h }}</button
    ><button @click="clearHistory()">清空历史</button></view
  >
</template>
