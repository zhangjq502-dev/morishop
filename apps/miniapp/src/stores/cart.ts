import { defineStore } from 'pinia';
import type { CartItem } from '@morishop/shared';
import { request } from '../services/request';

const CART_TAB_INDEX = 2;
const TAB_PAGES = new Set([
  'pages/index/index',
  'pages/category/index',
  'pages/cart/index',
  'pages/user/index',
]);

/**
 * 购物车状态集中到一处：底部 Tab 角标、页面勾选、数量都读同一个 store，
 * 避免各页面各拿一份数据互相覆盖。
 */
export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [] as CartItem[],
    selected: [] as string[],
    /** 每个购物车项的请求在途标记，用于连点保护 */
    syncing: {} as Record<string, boolean>,
  }),
  getters: {
    count: (s) => s.items.reduce((n, i) => n + i.quantity, 0),
    selectedItems: (s) => s.items.filter((i) => s.selected.includes(i.id)),
    totalCents: (s) =>
      s.items
        .filter((i) => s.selected.includes(i.id))
        .reduce((sum, i) => sum + i.quantity * i.sku.priceCents, 0),
  },
  actions: {
    async load(force = false) {
      if (!uni.getStorageSync('token')) {
        this.items = [];
        this.selected = [];
        this.syncBadge();
        return;
      }
      const items = await request<CartItem[]>(
        '/cart',
        'GET',
        undefined,
        {},
        force ? { force: true } : {},
      );
      this.items = items;
      // 默认勾选可售项
      this.selected = items
        .filter((i) => i.sku.stock > 0 && i.sku.product.status)
        .map((i) => i.id);
      this.syncBadge();
    },
    toggle(id: string, checked: boolean) {
      this.selected = checked
        ? Array.from(new Set(this.selected.concat(id)))
        : this.selected.filter((s) => s !== id);
    },
    // 数量先改在当前行上，显示的小计会立即响应。保存失败时恢复原值，在途标记按购物车项 ID 隔离。
    async updateQuantity(item: CartItem, next: number) {
      // 连点保护：同一项还有请求在途时直接忽略，避免重复写库
      if (this.syncing[item.id]) return;
      this.syncing[item.id] = true;
      const previous = item.quantity;
      item.quantity = next; // 先乐观更新，失败回滚
      try {
        await request('/cart/items/' + item.id, 'PATCH', { quantity: next });
      } catch (e) {
        item.quantity = previous;
        throw e;
      } finally {
        delete this.syncing[item.id];
        this.syncBadge();
      }
    },
    async remove(id: string) {
      if (this.syncing[id]) return;
      this.syncing[id] = true;
      try {
        await request('/cart/items/' + id, 'DELETE');
        this.items = this.items.filter((i) => i.id !== id);
        this.selected = this.selected.filter((s) => s !== id);
        this.syncBadge();
      } finally {
        delete this.syncing[id];
      }
    },
    syncBadge() {
      const pages = getCurrentPages();
      if (!TAB_PAGES.has(pages[pages.length - 1]?.route || '')) return;

      if (this.count > 0) {
        uni.setTabBarBadge({
          index: CART_TAB_INDEX,
          text: this.count > 99 ? '99+' : String(this.count),
          fail() {},
        });
      } else {
        uni.removeTabBarBadge({ index: CART_TAB_INDEX, fail() {} });
      }
    },
  },
});
