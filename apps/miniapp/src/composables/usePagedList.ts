import { ref, type Ref } from 'vue';
import type { CursorPage } from '@morishop/shared';

interface PagedList<T> {
  items: Ref<T[]>;
  loading: Ref<boolean>;
  finished: Ref<boolean>;
  error: Ref<string>;
  /** 重新从第一页拉取（切换筛选/排序时调用） */
  reset: () => Promise<void>;
  /** 追加下一页（触底时调用） */
  more: () => Promise<void>;
}

/**
 * 游标分页列表的通用逻辑。
 * - 分页互斥：loading 期间再次触底直接返回，不发第二个请求
 * - 结束状态：服务端 nextCursor 为 null 时置 finished，之后不再请求
 * - 过期响应：用序号标记，切换筛选后旧请求的结果不会写进列表
 * - 去重：按 id 过滤已存在项，翻页边界重复的数据不会出现两次
 */
export function usePagedList<T extends { id: string }>(
  fetchPage: (cursor: string | null) => Promise<CursorPage<T>>,
): PagedList<T> {
  const items = ref([]) as Ref<T[]>;
  const loading = ref(false);
  const finished = ref(false);
  const error = ref('');
  let cursor: string | null = null;
  let seq = 0;

  async function more() {
    if (loading.value || finished.value) return;
    const current = ++seq;
    loading.value = true;
    error.value = '';
    try {
      const page = await fetchPage(cursor);
      if (current !== seq) return;
      // 保留已加载页面的顺序，过滤这次返回中与已有商品重复的 ID。只有当前筛选条件对应的请求能推进游标。
      const seen = new Set(items.value.map((i) => i.id));
      items.value = items.value.concat(
        page.items.filter((i) => !seen.has(i.id)),
      );
      cursor = page.nextCursor;
      finished.value = !page.nextCursor;
    } catch (e) {
      if (current === seq)
        error.value = e instanceof Error ? e.message : '加载失败';
    } finally {
      if (current === seq) loading.value = false;
    }
  }

  async function reset() {
    // 序号自增让在途的旧请求失效，并复位分页状态
    seq++;
    cursor = null;
    items.value = [];
    finished.value = false;
    loading.value = false;
    await more();
  }

  return { items, loading, finished, error, reset, more };
}
