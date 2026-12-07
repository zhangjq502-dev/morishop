<script setup lang="ts">
import { ref } from 'vue';
import { request, action } from '../../services/request';
import { onLoad } from '@dcloudio/uni-app';
import type { Address } from '@morishop/shared';
const addressId = ref('');
const form = ref({
  receiver: '',
  phone: '',
  region: '',
  detail: '',
  isDefault: false,
});
// 通过路由中的地址 ID 区分编辑与新建。编辑时回填已有值，保存时按是否存在 ID 选择更新或创建接口。
onLoad((q) => {
  if (q?.id) {
    addressId.value = q.id;
    void action(async () => {
      const a = (await request<Address[]>('/addresses')).find(
        (a) => a.id === q.id,
      );
      if (a)
        form.value = {
          receiver: a.receiver,
          phone: a.phone,
          region: a.region,
          detail: a.detail,
          isDefault: a.isDefault,
        };
    });
  }
});
async function save() {
  if (
    !/^1\d{10}$/.test(form.value.phone) ||
    !form.value.receiver ||
    form.value.region.length < 2 ||
    form.value.detail.length < 2
  ) {
    uni.showToast({ title: '请填写完整地址和正确手机号', icon: 'none' });
    return;
  }
  await action(async () => {
    await request(
      '/addresses' + (addressId.value ? '/' + addressId.value : ''),
      addressId.value ? 'PATCH' : 'POST',
      form.value,
    );
    uni.navigateBack();
  });
}
function setRegion(event: { detail: { value: string[] } }) {
  form.value.region = event.detail.value.join(' ');
}
function setDefault(event: Event) {
  form.value.isDefault = (
    event as unknown as { detail: { value: boolean } }
  ).detail.value;
}
</script>
<template>
  <view class="page"
    ><view class="section-title">编辑地址</view
    ><input v-model="form.receiver" placeholder="收件人" maxlength="30" /><input
      v-model="form.phone"
      placeholder="手机号"
      type="number"
      maxlength="11"
    /><picker mode="region" @change="setRegion($event)">{{
      form.region || '选择省市区'
    }}</picker
    ><textarea
      v-model="form.detail"
      placeholder="街道、门牌号"
      maxlength="200"
    /><view class="row"
      >设为默认<switch
        :checked="form.isDefault"
        @change="setDefault($event)" /></view
    ><button @click="save">保存地址</button></view
  >
</template>
