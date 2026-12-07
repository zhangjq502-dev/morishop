<script setup lang="ts">
import { ref } from 'vue';
import { request, go, action } from '../../services/request';
import { onShow, onLoad } from '@dcloudio/uni-app';
import type { Address } from '@morishop/shared';
import AddressCard from '../../components/AddressCard.vue';
const items = ref<Address[]>([]);
const selecting = ref(false);
// 同一个地址列表支持管理和结算选址。select=1 表示从确认单进入，选择后把地址 ID 存下来并返回上一页。
onLoad((q) => (selecting.value = q?.select === '1'));
async function load() {
  await action(async () => {
    items.value = await request<Address[]>('/addresses');
  });
}
onShow(load);
function choose(a: Address) {
  if (selecting.value) {
    uni.setStorageSync('selectedAddress', a.id);
    uni.navigateBack();
  }
}
async function remove(id: string) {
  await action(async () => {
    await request('/addresses/' + id, 'DELETE');
    await load();
  });
}
</script>
<template>
  <view class="page"
    ><view class="section-title">收货地址</view
    ><view v-if="!items.length">暂无地址</view
    ><view v-for="a in items" :key="a.id"
      ><view @click="choose(a)"><AddressCard :address="a" /></view
      ><view class="row"
        ><button @click="go('/subpackages/address/edit?id=' + a.id)">
          编辑</button
        ><button @click="remove(a.id)">删除</button></view
      ></view
    ><button @click="go('/subpackages/address/edit')">新增地址</button></view
  >
</template>
