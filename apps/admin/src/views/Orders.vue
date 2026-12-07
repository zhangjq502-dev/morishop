<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  orderStatusLabels,
  type Order,
  type CursorPage,
} from '@morishop/shared';
import { api, perform } from '../api';

const items = ref<Order[]>([]);
const cursor = ref<string | null>(null);
const selected = ref<Order>();
const carrier = ref('');
const trackingNo = ref('');
const status = ref('');
const loading = ref(false);

const statusOptions = [
  { label: '全部状态', value: '' },
  ...Object.entries(orderStatusLabels).map(([value, label]) => ({
    label,
    value,
  })),
];

// 使用状态筛选和游标拼出订单列表查询。只有加载更多时附带游标，切换状态从第一页开始。
function buildQuery(more: boolean) {
  const params: string[] = [];
  if (status.value) params.push('status=' + status.value);
  if (more && cursor.value) params.push('cursor=' + cursor.value);
  return params.length ? '?' + params.join('&') : '';
}

async function load(more = false) {
  if (loading.value) return; // 分页互斥：上一页未返回时不重复请求
  loading.value = true;
  await perform(async () => {
    const p = await api<CursorPage<Order>>('/admin/orders' + buildQuery(more));
    items.value = more ? [...items.value, ...p.items] : p.items;
    cursor.value = p.nextCursor;
  });
  loading.value = false;
}

function changeStatus() {
  cursor.value = null;
  void load();
}

onMounted(() => load());

// 先确认物流信息，再调用发货接口。服务端校验订单状态和售后条件，成功后刷新列表。
async function ship() {
  const order = selected.value;
  if (!order) return;
  // 发货是状态流转的不可逆操作，先二次确认再提交
  const confirmed = await ElMessageBox.confirm(
    `确认为订单 ${order.orderNo} 发货？发货后用户不可再取消。`,
    '确认发货',
    {
      type: 'warning',
      confirmButtonText: '确认发货',
      cancelButtonText: '取消',
    },
  ).catch(() => false);
  if (!confirmed) return;
  await perform(async () => {
    await api('/admin/orders/' + order.id + '/ship', 'POST', {
      carrier: carrier.value,
      trackingNo: trackingNo.value,
    });
    ElMessage.success('已发货');
    selected.value = undefined;
    carrier.value = '';
    trackingNo.value = '';
    await load();
  });
}
</script>

<template>
  <section class="surface">
    <div class="toolbar">
      订单管理
      <el-select
        v-model="status"
        placeholder="全部状态"
        style="width: 160px; margin: 0 12px"
        @change="changeStatus"
      >
        <el-option
          v-for="o in statusOptions"
          :key="o.value"
          :label="o.label"
          :value="o.value"
        />
      </el-select>
      <el-button :loading="loading" @click="load()">刷新</el-button>
    </div>
    <el-table v-loading="loading" :data="items" empty-text="暂无订单">
      <el-table-column prop="orderNo" label="订单号" min-width="240" />
      <el-table-column label="状态">
        <template #default="{ row }">{{
          orderStatusLabels[row.status]
        }}</template>
      </el-table-column>
      <el-table-column label="金额">
        <template #default="{ row }">¥ {{ row.payableCents / 100 }}</template>
      </el-table-column>
      <el-table-column label="操作">
        <template #default="{ row }">
          <el-button link @click="selected = row">详情 / 发货</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-button v-if="cursor" @click="load(true)">加载更多</el-button>
  </section>

  <el-dialog
    :model-value="!!selected"
    title="订单详情"
    @close="selected = undefined"
  >
    <div v-if="selected">
      <p>{{ selected.orderNo }} · {{ orderStatusLabels[selected.status] }}</p>
      <p>
        {{ selected.receiverSnapshot.receiver }}
        {{ selected.receiverSnapshot.phone }}
      </p>
      <p>
        {{ selected.receiverSnapshot.region }}
        {{ selected.receiverSnapshot.detail }}
      </p>
      <p v-for="i in selected.items" :key="i.id">
        {{ i.productName }} {{ Object.values(i.skuSnapshot).join('/') }} ×
        {{ i.quantity }}
      </p>
      <p v-if="selected.shipment">
        {{ selected.shipment.carrier }} {{ selected.shipment.trackingNo }}
      </p>
      <el-alert
        v-if="selected.refund"
        title="该订单存在售后，请先处理"
        :closable="false"
      />
      <el-form
        v-if="
          selected.status === 'PENDING_SHIPMENT' &&
          (!selected.refund || selected.refund.status === 'REJECTED')
        "
        label-width="80px"
      >
        <el-form-item label="物流公司"
          ><el-input v-model="carrier"
        /></el-form-item>
        <el-form-item label="快递单号">
          <el-input v-model="trackingNo" />
        </el-form-item>
        <el-button
          type="primary"
          :disabled="!carrier || !trackingNo"
          @click="ship"
        >
          确认发货
        </el-button>
      </el-form>
    </div>
  </el-dialog>
</template>
