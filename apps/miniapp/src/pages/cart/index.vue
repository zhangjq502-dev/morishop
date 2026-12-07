<script setup lang="ts">
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import type { CartItem } from '@morishop/shared';
import { go, action } from '../../services/request';
import { useCartStore } from '../../stores/cart';
import { usePage } from '../../composables/usePage';
import QuantityStepper from '../../components/QuantityStepper.vue';
import PriceText from '../../components/PriceText.vue';

const cart = useCartStore();
const { busy, error, run } = usePage();

const saleable = computed(() =>
  cart.items.filter((i) => i.sku.stock > 0 && i.sku.product.status),
);
const allChecked = computed(
  () =>
    saleable.value.length > 0 && cart.selected.length === saleable.value.length,
);

async function load() {
  await run(() => cart.load(true));
}

// 详情页加入购物车后写的是服务端。每次回到购物车 Tab 时重新读取，才能显示其他页面刚修改的数量。
onShow(() => {
  if (uni.getStorageSync('token')) void load();
});

function onSelectChange(e: { detail: { value: string[] } }) {
  cart.selected = e.detail.value;
}

function toggleAll() {
  cart.selected = allChecked.value ? [] : saleable.value.map((i) => i.id);
}

function changeQuantity(item: CartItem, n: number) {
  void action(() => cart.updateQuantity(item, n));
}

function remove(id: string) {
  void action(() => cart.remove(id));
}

// 把勾选项转换成结算需要的 SKU 和数量，通过本地存储交给订单确认页。最终价格由后端报价。
function checkout() {
  const lines = cart.selectedItems;
  if (!lines.length) return;
  uni.setStorageSync(
    'checkoutItems',
    lines.map((i) => ({ skuId: i.sku.id, quantity: i.quantity })),
  );
  go('/subpackages/order/confirm');
}
</script>

<template>
  <view class="page">
    <view class="section-title">购物车</view>
    <view v-if="error" class="error" @click="load">{{ error }} · 重试</view>
    <button v-if="!cart.items.length" @click="go('/subpackages/auth/login')">
      暂无商品，登录后添加好物
    </button>
    <checkbox-group @change="onSelectChange">
      <view v-for="i in cart.items" :key="i.id" class="panel">
        <checkbox
          :value="i.id"
          :checked="cart.selected.includes(i.id)"
          :disabled="!i.sku.stock || !i.sku.product.status"
        />
        <text
          >{{ i.sku.product.name }} ·
          {{ Object.values(i.sku.specs).join('/') }}</text
        >
        <PriceText :value="i.sku.priceCents" />
        <QuantityStepper
          :model-value="i.quantity"
          :max="Math.min(99, i.sku.stock)"
          @update:model-value="changeQuantity(i, $event)"
        />
        <button @click="remove(i.id)">移除</button>
      </view>
    </checkbox-group>
    <view class="panel select-all" @click="toggleAll">
      <text>{{ allChecked ? '取消全选' : '全选' }}</text>
      <text>合计 <PriceText :value="cart.totalCents" /></text>
    </view>
    <button :disabled="busy || !cart.selected.length" @click="checkout">
      去结算（{{ cart.selected.length }}）
    </button>
  </view>
</template>

<style scoped lang="scss">
.select-all {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
