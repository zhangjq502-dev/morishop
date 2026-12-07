import { ref } from 'vue';

/**
 * 单次加载的通用状态机。
 * run() 用自增序号标记"第几次加载"，只有最后一次的返回值会被采纳，
 * 之前发出的慢请求回来时直接丢弃，避免快速切换筛选条件导致旧数据覆盖新数据。
 */
export function usePage() {
  const busy = ref(false);
  const error = ref('');
  let seq = 0;

  // 较早的调用结束时也会执行 finally，所以清除 busy 前需要再次检查序号。需要防止旧结果覆盖时，在 run 返回后再更新页面数据。
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    const current = ++seq;
    busy.value = true;
    error.value = '';
    try {
      const result = await fn();
      return current === seq ? result : undefined;
    } catch (e) {
      if (current === seq)
        error.value = e instanceof Error ? e.message : '加载失败';
      return undefined;
    } finally {
      if (current === seq) busy.value = false;
    }
  }

  return { busy, error, run };
}
