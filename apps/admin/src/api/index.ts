import type { ApiResponse } from '@morishop/shared';
import { ElMessage } from 'element-plus';
// 管理台统一从 /api/v1 读取和写入数据。每次请求使用 sessionStorage 中的管理员凭证，401 时清理该凭证并返回登录页。
export async function api<T>(
  path: string,
  method = 'GET',
  data?: unknown,
): Promise<T> {
  const response = await fetch('/api/v1' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (sessionStorage.getItem('adminToken') || ''),
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  const body = (await response.json()) as ApiResponse<T>;
  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem('adminToken');
      location.hash = '#/login';
    }
    throw new Error(body.message || '请求失败');
  }
  return body.data;
}
// 把接口或操作抛出的错误统一显示为 Element Plus 消息，由具体视图决定成功时的反馈与刷新。
export async function perform(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '操作失败');
  }
}
