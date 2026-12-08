import type { ApiResponse } from '@morishop/shared';

// 编译时可用 VITE_API_URL 指向对应的 API。默认回环地址用于微信开发者工具和本机 API 联调。
const base = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3000/api/v1';
type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** 读缓存默认有效期：商品/分类这类弱实时数据 30s 内复用，避免重复请求 */
const DEFAULT_TTL = 30_000;

interface CacheEntry {
  expireAt: number;
  data: unknown;
}

/** 读缓存：path + 入参 -> 结果 */
const cache = new Map<string, CacheEntry>();
/** 请求合并：同一 key 在途时复用同一个 Promise，不发第二次 */
const inflight = new Map<string, Promise<unknown>>();

function keyOf(path: string, data?: unknown) {
  return data === undefined ? path : path + '|' + JSON.stringify(data);
}

/** 写操作后让相关读缓存失效，避免脏读；不传前缀则全量失效 */
export function invalidate(prefix?: string) {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const k of Array.from(cache.keys()))
    if (k.startsWith(prefix)) cache.delete(k);
}

// 把 uni.request 的回调封装成 Promise。调用方拿到统一响应中的 data，HTTP 或业务错误统一交给页面处理。
function send<T>(
  path: string,
  method: Method,
  data: unknown,
  extra: Record<string, string>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    uni.request({
      url: base + path,
      method: method === 'PATCH' ? 'POST' : method,
      data: data as object,
      timeout: 10000,
      header: {
        'Content-Type': 'application/json',
        // 微信侧不支持 PATCH，用固定头做方法覆盖，服务端只认这一种转换
        ...(method === 'PATCH' ? { 'X-HTTP-Method-Override': 'PATCH' } : {}),
        Authorization: 'Bearer ' + (uni.getStorageSync('token') || ''),
        ...extra,
      },
      success(res) {
        const body = res.data as ApiResponse<T>;
        // 微信换码失败也会返回 401，登录页直接显示原因。
        if (res.statusCode === 401 && path !== '/auth/wechat/login') {
          uni.removeStorageSync('token');
          invalidate();
          uni.navigateTo({ url: '/subpackages/auth/login' });
        }
        if (res.statusCode >= 200 && res.statusCode < 300 && body.code === 0)
          resolve(body.data);
        else reject(new Error(body.message || '请求失败'));
      },
      fail() {
        reject(new Error('网络连接失败，请检查 API 地址'));
      },
    });
  });
}

export interface RequestOptions {
  /** 读缓存有效期，0 表示不缓存 */
  ttl?: number;
  /** 跳过缓存，强制拉取 */
  force?: boolean;
}

export function request<T>(
  path: string,
  method: Method = 'GET',
  data?: unknown,
  extra: Record<string, string> = {},
  options: RequestOptions = {},
): Promise<T> {
  // 写操作不缓存、不合并，直接发请求并让读缓存失效
  if (method !== 'GET') {
    invalidate();
    return send<T>(path, method, data, extra);
  }

  // 先尝试读取尚未过期的结果，再检查同一个请求是否仍在进行。force 只跳过结果缓存，相同参数的在途请求仍可复用。
  const key = keyOf(path, data);
  const ttl = options.ttl === undefined ? DEFAULT_TTL : options.ttl;
  const hit = cache.get(key);
  if (!options.force && ttl > 0 && hit && hit.expireAt > Date.now())
    return Promise.resolve(hit.data as T);

  const running = inflight.get(key);
  if (running) return running as Promise<T>;

  const task = send<T>(path, method, data, extra).then(
    (result) => {
      inflight.delete(key);
      if (ttl > 0) cache.set(key, { expireAt: Date.now() + ttl, data: result });
      return result;
    },
    (error) => {
      inflight.delete(key);
      throw error;
    },
  );
  inflight.set(key, task);
  return task;
}

export async function action(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    uni.showToast({
      title: e instanceof Error ? e.message : '操作失败',
      icon: 'none',
    });
  }
}

export const go = (url: string) => uni.navigateTo({ url });
