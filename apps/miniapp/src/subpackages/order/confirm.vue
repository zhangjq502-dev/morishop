<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import type {
  Address,
  CheckoutInput,
  CheckoutQuote,
  Order,
  UserCoupon,
} from '@morishop/shared';
import { go, request } from '../../services/request';
import AddressCard from '../../components/AddressCard.vue';
import PriceText from '../../components/PriceText.vue';
import { usePage } from '../../composables/usePage';

const { busy, error, run } = usePage();
const {
  busy: loadingOptions,
  error: optionsError,
  run: runOptions,
} = usePage();
const addresses = ref<Address[]>([]);
const coupons = ref<UserCoupon[]>([]);
const items = ref<CheckoutInput['items']>([]);
const chosen = ref('');
const couponId = ref('');
const quoted = ref<{ input: CheckoutInput; quote: CheckoutQuote }>();
const submitting = ref(false);
const key =
  'checkout-' + Date.now() + '-' + Math.random().toString(36).slice(2);
const address = computed(() =>
  addresses.value.find((a) => a.id === chosen.value),
);
const couponNames = computed(() => [
  '不使用优惠券',
  ...coupons.value.map((c) => c.coupon.name),
]);
const selectedCouponIndex = computed(
  () => coupons.value.findIndex((c) => c.id === couponId.value) + 1,
);
const quote = computed(() => quoted.value?.quote);

async function preview() {
  quoted.value = undefined;
  const input: CheckoutInput = {
    addressId: chosen.value,
    items: items.value,
    ...(couponId.value ? { couponId: couponId.value } : {}),
  };
  // 只写入 run 接受的结果。慢请求若属于上一次选券，不会覆盖当前报价。
  const result = await run(() =>
    input.addressId && input.items.length
      ? request<CheckoutQuote>('/orders/preview', 'POST', input)
      : Promise.resolve(undefined),
  );
  if (result) quoted.value = { input, quote: result };
}

async function loadOptions() {
  quoted.value = undefined;
  const options = await runOptions(() =>
    Promise.all([
      request<Address[]>('/addresses', 'GET', undefined, {}, { force: true }),
      request<UserCoupon[]>('/coupons/mine'),
    ]),
  );
  if (!options) return;

  const [nextAddresses, nextCoupons] = options;
  const storedItems = uni.getStorageSync('checkoutItems');
  items.value = Array.isArray(storedItems) ? storedItems : [];
  addresses.value = nextAddresses;
  coupons.value = nextCoupons.filter((c) => c.status === 'AVAILABLE');
  const preferred = uni.getStorageSync('selectedAddress') || chosen.value;
  chosen.value =
    nextAddresses.find((a) => a.id === preferred)?.id ||
    nextAddresses[0]?.id ||
    '';
  if (!coupons.value.some((c) => c.id === couponId.value)) couponId.value = '';
  await preview();
}

onShow(() => void loadOptions());

function changeCoupon(event: { detail: { value: string | number } }) {
  couponId.value = coupons.value[Number(event.detail.value) - 1]?.id || '';
  void preview();
}

function selectAddress() {
  if (!submitting.value) go('/subpackages/address/list?select=1');
}

async function submit() {
  if (
    busy.value ||
    submitting.value ||
    loadingOptions.value ||
    optionsError.value ||
    !quoted.value
  )
    return;
  // 提交当前屏幕显示的报价对应的输入，服务端会重新验证价格、库存和优惠券。
  const { input } = quoted.value;
  submitting.value = true;
  try {
    const order = await run(() =>
      request<Order>('/orders', 'POST', input, { 'Idempotency-Key': key }),
    );
    if (!order) return;
    uni.removeStorageSync('checkoutItems');
    uni.redirectTo({ url: '/subpackages/order/detail?id=' + order.id });
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <view class="page">
    <view class="section-title">确认订单</view>
    <view @click="selectAddress">
      <AddressCard v-if="address" :address="address" />
      <button v-else :disabled="submitting">选择收货地址</button>
    </view>
    <picker
      :range="couponNames"
      :value="selectedCouponIndex"
      :disabled="loadingOptions || submitting"
      @change="changeCoupon"
    >
      优惠券：{{ couponNames[selectedCouponIndex] }}
    </picker>
    <view v-if="optionsError" class="error" @click="loadOptions">
      {{ optionsError }} · 重试
    </view>
    <view v-else-if="error" class="error" @click="!quote && preview()">
      {{ error }}{{ quote ? '' : ' · 重试报价' }}
    </view>
    <view v-if="loadingOptions || (busy && !submitting)" class="muted"
      >正在核算订单…</view
    >
    <view v-else-if="!items.length && !optionsError" class="muted"
      >请先在购物车选择商品</view
    >
    <template v-if="quote && !loadingOptions && !optionsError">
      <view class="section-title">商品明细</view>
      <view
        v-for="item in quote.items"
        :key="item.skuId"
        class="panel row checkout-item"
      >
        <image
          v-if="item.image"
          class="checkout-image"
          :src="item.image"
          mode="aspectFill"
        />
        <view class="checkout-description">
          <view>{{ item.productName }}</view>
          <view class="muted"
            >{{ Object.values(item.skuSnapshot).join(' / ') }} · ×{{
              item.quantity
            }}</view
          >
        </view>
        <PriceText :value="item.priceCents * item.quantity" />
      </view>
      <view class="panel">
        <view class="row"
          >商品金额 <PriceText :value="quote.goodsAmountCents"
        /></view>
        <view class="row">优惠 <PriceText :value="quote.discountCents" /></view>
        <view class="row">运费 <PriceText :value="quote.shippingCents" /></view>
        <view class="row">应付 <PriceText :value="quote.payableCents" /></view>
      </view>
    </template>
    <button
      :disabled="
        busy || loadingOptions || submitting || !!optionsError || !quote
      "
      @click="submit"
    >
      提交订单
    </button>
  </view>
</template>

<style scoped lang="scss">
.checkout-item {
  justify-content: flex-start;
}
.checkout-image {
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  border-radius: $radius;
}
.checkout-description {
  flex: 1;
  min-width: 0;
}
</style>
