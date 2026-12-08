// 共享订单状态定义。服务端校验可以发生的状态转换，页面根据响应中的状态决定显示哪些操作。
export enum OrderStatus {
  PendingPayment = 'PENDING_PAYMENT',
  PendingShipment = 'PENDING_SHIPMENT',
  Shipped = 'SHIPPED',
  Completed = 'COMPLETED',
  Canceled = 'CANCELED',
  Closed = 'CLOSED',
  Refunded = 'REFUNDED',
}
export interface Product {
  id: string;
  name: string;
  categoryId: string;
  priceCents: number;
  image: string;
  tagline: string;
}
export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
  requestId: string;
}
// nextCursor 是服务端提供的下次查询起点。列表末尾返回 null，前端据此停止触底请求。
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface Category {
  id: string;
  name: string;
  sort: number;
  status: boolean;
}

export interface Banner {
  id: string;
  title: string;
  image: string;
  link: string;
  sort: number;
  status: boolean;
}

/** 首页首屏聚合返回：分类 + Banner + 首批商品，一次请求拿完 */
export interface HomeFeed {
  categories: Pick<Category, 'id' | 'name'>[];
  banners: Pick<Banner, 'id' | 'title' | 'image' | 'link'>[];
  products: CursorPage<Product>;
}
export function formatPrice(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0)
    throw new RangeError('金额必须为非负安全整数分');
  return (cents / 100).toFixed(2);
}

export interface Sku {
  id: string;
  skuCode: string;
  /** 为空时使用所属商品的封面。 */
  image?: string | null;
  specs: Record<string, string>;
  priceCents: number;
  stock: number;
}
export interface ProductDetail extends Product {
  description: string;
  status: boolean;
  skus: Sku[];
}
export interface Address {
  id: string;
  receiver: string;
  phone: string;
  region: string;
  detail: string;
  isDefault: boolean;
}
export interface CartItem {
  id: string;
  quantity: number;
  sku: Sku & { product: ProductDetail };
}
export interface Coupon {
  id: string;
  name: string;
  thresholdCents: number;
  valueCents: number;
  validFrom: string;
  validTo: string;
  totalQuantity: number;
  claimed: number;
}
export interface UserCoupon {
  id: string;
  status: string;
  coupon: Coupon;
}
// 小程序向服务端提交的结算参数。items 用 SKU ID 区分同一商品的不同规格，couponId 指用户已领取的券。
export interface CheckoutInput {
  addressId: string;
  items: { skuId: string; quantity: number }[];
  couponId?: string;
}
// 服务端计算出的报价。四项金额统一以整数分表示，页面展示前通过 formatPrice 格式化。
export interface Quote {
  goodsAmountCents: number;
  discountCents: number;
  shippingCents: number;
  payableCents: number;
}
export interface CheckoutLine {
  skuId: string;
  productName: string;
  image: string;
  skuSnapshot: Record<string, string>;
  priceCents: number;
  quantity: number;
}
export interface CheckoutQuote extends Quote {
  items: CheckoutLine[];
}
export interface Refund {
  id: string;
  orderId: string;
  reason: string;
  status: string;
  amountCents: number;
}
export interface Order extends Quote {
  id: string;
  orderNo: string;
  status: string;
  createdAt: string;
  expireAt: string;
  receiverSnapshot: Omit<Address, 'id' | 'isDefault'>;
  items: (CheckoutLine & { id: string })[];
  payment: { status: string } | null;
  shipment: { carrier: string; trackingNo: string } | null;
  refund: Refund | null;
}
export const orderStatusLabels: Record<string, string> = {
  PENDING_PAYMENT: '待付款',
  PENDING_SHIPMENT: '待发货',
  SHIPPED: '待收货',
  COMPLETED: '已完成',
  CANCELED: '已取消',
  CLOSED: '已关闭',
  REFUNDED: '已退款',
};
// 逐一核对每个 SKU 所需的规格键值，返回第一个全部相符的 SKU。缺一个必需选项时，该 SKU 就不会匹配。
export function matchSku(skus: Sku[], specs: Record<string, string>) {
  return skus.find((s) =>
    Object.entries(s.specs).every(([k, v]) => specs[k] === v),
  );
}
