<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { Refund, CursorPage } from '@morishop/shared';
import { api, perform } from '../api';
const items = ref<Refund[]>([]);
const cursor = ref<string | null>(null);
async function load(more = false) {
  await perform(async () => {
    const p = await api<CursorPage<Refund>>(
      '/admin/refunds' +
        (more && cursor.value ? '?cursor=' + cursor.value : ''),
    );
    items.value = more ? [...items.value, ...p.items] : p.items;
    cursor.value = p.nextCursor;
  });
}
onMounted(() => load());
// 审批前对操作再确认，随后把同意或拒绝发送给服务端。订单与支付状态由服务端的售后事务更新。
async function review(id: string, approved: boolean) {
  const confirmed = await ElMessageBox.confirm(
    approved
      ? '审批通过会执行演示退款并回滚未发货订单的库存，确认通过？'
      : '确认驳回该售后申请？',
    approved ? '确认通过' : '确认驳回',
    {
      type: 'warning',
      confirmButtonText: approved ? '确认通过' : '确认驳回',
      cancelButtonText: '取消',
    },
  ).catch(() => false);
  if (!confirmed) return;
  await perform(async () => {
    await api('/admin/refunds/' + id + '/review', 'POST', { approved });
    await load();
    ElMessage.success('审批已提交');
  });
}
</script>
<template>
  <section class="surface">
    <div class="toolbar">
      售后管理<el-button @click="load()">刷新</el-button>
    </div>
    <el-alert
      title="审核通过执行演示退款，不产生真实资金交易；已发货退货需线下核实。"
      :closable="false"
    /><el-table :data="items"
      ><el-table-column prop="orderId" label="订单" /><el-table-column
        prop="reason"
        label="原因"
      /><el-table-column prop="status" label="状态" /><el-table-column
        label="操作"
        ><template #default="{ row }"
          ><template v-if="row.status === 'PENDING'"
            ><el-button link @click="review(row.id, true)">通过</el-button
            ><el-button link @click="review(row.id, false)"
              >拒绝</el-button
            ></template
          ></template
        ></el-table-column
      ></el-table
    ><el-button v-if="cursor" @click="load(true)">加载更多</el-button>
  </section>
</template>
