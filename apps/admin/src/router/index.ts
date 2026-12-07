import { createRouter, createWebHashHistory } from 'vue-router';
// 使用动态 import 加载各管理视图。进入相应路由时才加载对应代码，Catalog 由多个资源路由复用。
const Login = () => import('../views/Login.vue');
const Dashboard = () => import('../views/Dashboard.vue');
const Products = () => import('../views/Products.vue');
const Orders = () => import('../views/Orders.vue');
const Refunds = () => import('../views/Refunds.vue');
const Catalog = () => import('../views/Catalog.vue');
export const menus = [
  ['/', '工作台'],
  ['/products', '商品管理'],
  ['/categories', '分类管理'],
  ['/orders', '订单管理'],
  ['/refunds', '售后管理'],
  ['/coupons', '优惠券管理'],
  ['/users', '用户管理'],
  ['/banners', '运营管理'],
];
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: Login },
    { path: '/', component: Dashboard },
    { path: '/products', component: Products },
    { path: '/orders', component: Orders },
    { path: '/refunds', component: Refunds },
    ...['categories', 'coupons', 'users', 'banners'].map((name) => ({
      path: '/' + name,
      component: Catalog,
      props: { resource: name },
    })),
  ],
});
// 前端守卫根据本地凭证决定是否显示登录页。管理员身份仍由 API 对每次受保护请求校验。
router.beforeEach((to) => {
  if (to.path !== '/login' && !sessionStorage.getItem('adminToken'))
    return '/login';
});
