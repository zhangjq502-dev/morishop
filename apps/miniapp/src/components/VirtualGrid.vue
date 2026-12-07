<script setup lang="ts" generic="T extends { id: string }">
import { computed, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    items: T[];
    /** 单卡片高度，rpx */
    itemHeight: number;
    /** 卡片间距，rpx */
    gap?: number;
    columns?: number;
    /** 滚动视口高度，px（虚拟列表必须有确定的可视区高度） */
    height: number;
    /** 可视区上下各多渲染几行，减少快速滚动白屏 */
    buffer?: number;
    loading?: boolean;
    finished?: boolean;
    emptyText?: string;
  }>(),
  {
    gap: 24,
    columns: 2,
    buffer: 2,
    loading: false,
    finished: false,
    emptyText: '暂无商品',
  },
);

const emit = defineEmits<{ loadmore: [] }>();

// scroll-view 的 scrollTop 以像素为单位。先把 rpx 尺寸换算成像素，再依据滚动距离计算可见行。
const ratio = uni.getSystemInfoSync().windowWidth / 750;
const cellHeight = computed(() => props.itemHeight * ratio);
const gapPx = computed(() => props.gap * ratio);
const rowHeight = computed(() => cellHeight.value + gapPx.value);
const totalRows = computed(() => Math.ceil(props.items.length / props.columns));
const totalHeight = computed(() => totalRows.value * rowHeight.value);

const scrollTop = ref(0);
const startRow = ref(0);
const endRow = ref(0);

/** 只渲染可视区 ± buffer 的行，其余用占位高度撑起滚动条 */
function recalc() {
  const first = Math.floor(scrollTop.value / rowHeight.value) - props.buffer;
  startRow.value = Math.max(0, first);
  endRow.value = Math.min(
    totalRows.value,
    Math.ceil((scrollTop.value + props.height) / rowHeight.value) +
      props.buffer,
  );
}

watch(() => [props.items.length, props.height], recalc);

// 每个渲染行使用原列表的行号计算偏移。即使前面的商品已移出视口，当前行仍会出现在完整列表中对应的位置。
const visibleRows = computed(() => {
  const rows: { key: number; top: number; cells: T[] }[] = [];
  for (let r = startRow.value; r < endRow.value; r++) {
    rows.push({
      key: r,
      top: r * rowHeight.value,
      cells: props.items.slice(
        r * props.columns,
        r * props.columns + props.columns,
      ),
    });
  }
  return rows;
});

function onScroll(e: { detail: { scrollTop: number } }) {
  scrollTop.value = e.detail.scrollTop;
  recalc();
  if (props.loading || props.finished) return;
  // 距离底部不足一屏的 1/3 时预取下一页
  if (e.detail.scrollTop + props.height >= totalHeight.value - props.height / 3)
    emit('loadmore');
}
</script>

<template>
  <scroll-view
    class="vgrid"
    scroll-y
    :style="{ height: height + 'px' }"
    :enhanced="true"
    :show-scrollbar="false"
    @scroll="onScroll"
  >
    <view class="spacer" :style="{ height: totalHeight + 'px' }">
      <view
        v-for="row in visibleRows"
        :key="row.key"
        class="row"
        :style="{
          top: row.top + 'px',
          height: cellHeight + 'px',
          gap: gapPx + 'px',
        }"
      >
        <view
          v-for="cell in row.cells"
          :key="cell.id"
          class="cell"
          :style="{ height: cellHeight + 'px' }"
        >
          <slot :item="cell" />
        </view>
      </view>
    </view>
    <view v-if="items.length && loading" class="tip">加载中…</view>
    <view v-else-if="items.length && finished" class="tip">没有更多了</view>
    <view v-else-if="!items.length && !loading" class="tip">{{
      emptyText
    }}</view>
  </scroll-view>
</template>

<style scoped lang="scss">
.vgrid {
  width: 100%;
}
.spacer {
  position: relative;
  width: 100%;
}
.row {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
}
.cell {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.tip {
  text-align: center;
  color: $muted;
  font-size: 24rpx;
  padding: 24rpx 0 40rpx;
}
</style>
