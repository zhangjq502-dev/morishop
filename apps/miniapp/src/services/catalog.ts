import type { ProductDetail, CursorPage } from '@morishop/shared';
import { request } from './request';
export const categories = [
  { id: 'home', name: '自然家居' },
  { id: 'digital', name: '数码配件' },
  { id: 'daily', name: '日常好物' },
];
export async function getProducts() {
  return (await request<CursorPage<ProductDetail>>('/products')).items;
}
