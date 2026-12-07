<script setup lang="ts">
import { ref } from 'vue';
import { request, go, action } from '../../services/request';
import { onShow } from '@dcloudio/uni-app';
import type {
  Address,
  UserCoupon,
  CheckoutInput,
  Quote,
  Order,
} from '@morishop/shared';
import AddressCard from '../../components/AddressCard.vue';
import PriceText from '../../components/PriceText.vue';
import { usePage } from '../../composables/usePage';
const { busy, error, run } = usePage();
const addresses = ref<Address[]>([]);
const coupons = ref<UserCoupon[]>([]);
const chosen = ref('');
const couponId = ref('');
const quote = ref<Quote>();
// 同一确认页生成一次幂等键。相同请求重试会由服务端复用已有订单；用同一个键提交不同请求时会触发冲突校验。
const key = ref(
  'checkout-' + Date.now() + '-' + Math.random().toString(36).slice(2),
);
// 报价和下单复用同一份输入结构，里面只有地址、规格、数量和可选的持券 ID。金额取自服务端返回的报价。
function input(): CheckoutInput {
  return {
    addressId: chosen.value,
    items: uni.getStorageSync('checkoutItems') || [],
    ...(couponId.value ? { couponId: couponId.value } : {}),
  };
}
async function preview() {
  quote.value = undefined;
  await run(async () => {
    quote.value = await request<Quote>('/orders/preview', 'POST', input());
  });
}
// 从地址页返回后读取选中的地址并重新报价。直接打开确认页时使用地址列表的第一项作为回退。
onShow(
  () =>
    void action(async () => {
      addresses.value = await request<Address[]>('/addresses');
      coupons.value = (await request<UserCoupon[]>('/coupons/mine')).filter(
        (c) => c.status === 'AVAILABLE',
      );
      chosen.value =
        uni.getStorageSync('selectedAddress') || addresses.value[0]?.id || '';
      if (chosen.value) await preview();
    }),
);
// 服务端确认创建后清掉此次结算数据，再替换为订单详情页，返回时就不会重新进入已提交的确认页。
async function submit() {
  await run(async () => {
    const o = await request<Order>('/orders', 'POST', input(), {
      'Idempotency-Key': key.value,
    });
    uni.removeStorageSync('checkoutItems');
    uni.redirectTo({ url: '/subpackages/order/detail?id=' + o.id });
  });
}
</script>
<template>
  <view class="page"
    ><view class="section-title">确认订单</view
    ><view @click="go('/subpackages/address/list?select=1')"
      ><AddressCard
        v-if="addresses.find((a) => a.id === chosen)"
        :address="addresses.find((a) => a.id === chosen)!"
      /><button v-else>选择收货地址</button></view
    ><picker
      :range="['不使用优惠券', ...coupons.map((c) => c.coupon.name)]"
      @change="
        couponId = Number($event.detail.value)
          ? coupons[Number($event.detail.value) - 1].id
          : '';
        preview();
      "
      >优惠券：{{
        coupons.find((c) => c.id === couponId)?.coupon.name || '不使用'
      }}</picker
    ><view v-if="error" class="error">{{ error }}</view
    ><view v-if="quote" class="panel"
      ><view>商品金额 <PriceText :value="quote.goodsAmountCents" /></view
      ><view>优惠 <PriceText :value="quote.discountCents" /></view
      ><view>运费 <PriceText :value="quote.shippingCents" /></view
      ><view>应付 <PriceText :value="quote.payableCents" /></view></view
    ><button :disabled="busy || !quote" @click="submit">提交订单</button></view
  >
</template>
