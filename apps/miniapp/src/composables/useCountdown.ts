import { computed, onUnmounted, ref } from 'vue';

/**
 * 倒计时：读取服务端下发的 expireAt，本地只负责展示与到点回调。
 * 到期时间以服务端为准，本地不参与"是否超时"的判定（判定在服务端做）。
 */
export function useCountdown(
  readExpireAt: () => string | undefined,
  onExpire?: () => void,
) {
  const remainMs = ref(0);
  let timer: ReturnType<typeof setInterval> | undefined;

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  function tick() {
    // 每一次都用到期时间减去当前时间。即使切后台后定时器延迟执行，再次触发也能重新算出剩余时间。
    const target = readExpireAt();
    remainMs.value = target
      ? Math.max(0, new Date(target).getTime() - Date.now())
      : 0;
    if (target && remainMs.value === 0) {
      stop();
      onExpire?.();
    }
  }

  function start() {
    stop();
    tick();
    if (remainMs.value > 0) timer = setInterval(tick, 1000);
  }

  onUnmounted(stop);

  const text = computed(() => {
    const total = Math.floor(remainMs.value / 1000);
    const m = String(Math.floor(total / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    return m + ':' + s;
  });

  return { remainMs, text, start, stop };
}
