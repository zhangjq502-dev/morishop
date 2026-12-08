<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { request } from '../../services/request';
import { onLoad } from '@dcloudio/uni-app';
import type { ProductDetail } from '@morishop/shared';
import SkuSelector from '../../components/SkuSelector.vue';
import QuantityStepper from '../../components/QuantityStepper.vue';
import PriceText from '../../components/PriceText.vue';
import { usePage } from '../../composables/usePage';
const { busy, error, run } = usePage();
const product = ref<ProductDetail>();
const selected = ref('');
const quantity = ref(1);
// 商品 ID 用于请求详情，SKU ID 标识实际购买的规格。切换 selected 会重新查找 SKU，更新价格和可购数量。
const sku = computed(() =>
  product.value?.skus.find((s) => s.id === selected.value),
);
const images = computed(() =>
  Array.from(
    new Set(
      [sku.value?.image, product.value?.image].filter(
        (image): image is string => Boolean(image),
      ),
    ),
  ),
);
const maxQuantity = computed(() => Math.min(sku.value?.stock ?? 0, 99));
const currentImage = ref(0);

watch(sku, () => {
  currentImage.value = 0;
  quantity.value = Math.min(quantity.value, Math.max(1, maxQuantity.value));
});

// 页面路由参数来自商品卡片的 ?id=。详情加载完成后，初始选中第一个有货规格。
onLoad(
  (q) =>
    void run(async () => {
      product.value = await request<ProductDetail>('/products/' + q?.id);
      selected.value = product.value.skus.find((s) => s.stock > 0)?.id || '';
    }),
);
// 提交 SKU ID 和数量。库存与上架状态会在后端校验；成功后提示，切到购物车时再读取持久化数据。
async function add() {
  if (!sku.value) return;
  await run(async () => {
    await request('/cart/items', 'POST', {
      skuId: sku.value!.id,
      quantity: quantity.value,
    });
    uni.showToast({ title: '已加入购物车' });
  });
}
function openCart() {
  uni.switchTab({ url: '/pages/cart/index' });
}
</script>
<template>
  <view class="page"
    ><view v-if="busy">加载中…</view
    ><view v-if="error" class="error">{{ error }}</view
    ><view v-if="product"
      ><swiper
        v-if="images.length"
        :current="currentImage"
        :indicator-dots="images.length > 1"
        @change="currentImage = $event.detail.current"
      >
        <swiper-item v-for="image in images" :key="image">
          <image
            :src="image"
            mode="aspectFit"
            style="width: 100%; height: 100%" /></swiper-item></swiper
      ><view class="section-title">{{ product.name }}</view
      ><PriceText :value="sku?.priceCents ?? product.priceCents" /><view
        class="panel"
        >{{ product.description }}</view
      ><SkuSelector v-model="selected" :skus="product.skus" /><QuantityStepper
        v-model="quantity"
        :max="maxQuantity"
      /><button
        :disabled="!sku || !sku.stock || quantity > sku.stock || busy"
        @click="add"
      >
        加入购物车</button
      ><button @click="openCart()">去购物车结算</button></view
    ></view
  >
</template>
