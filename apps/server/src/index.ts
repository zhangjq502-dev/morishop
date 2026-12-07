import { createApp } from './app';
import { db } from './db';
import { expireOrders } from './modules/order/service';
if (process.env.NODE_ENV === 'production' && process.env.ENABLE_MOCK === 'true')
  throw new Error('生产环境禁止启用模拟登录和支付');
// 启动只绑定本机回环地址的 API。页面请求由 Express 处理，数据库由 Prisma 在执行查询时连接。
const server = createApp().listen(
  Number(process.env.PORT || 3000),
  '127.0.0.1',
  () => console.log('MoriShop API: http://127.0.0.1:3000/api/v1'),
);
// 服务端定时扫描到期未付款订单，统一通过关单逻辑释放预留库存和优惠券。
const timer = setInterval(
  () => void expireOrders().catch(console.error),
  30000,
);
process.on('SIGTERM', () => {
  clearInterval(timer);
  server.close(() => void db.$disconnect());
});
