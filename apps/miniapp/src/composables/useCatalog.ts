import { ref, onMounted } from 'vue';
import type { Product } from '@morishop/shared';
import { getProducts } from '../services/catalog';
export function useCatalog() {
  const products = ref<Product[]>([]);
  const loading = ref(true);
  const error = ref('');
  async function load() {
    loading.value = true;
    error.value = '';
    try {
      products.value = await getProducts();
    } catch {
      error.value = '暂时无法加载商品';
    } finally {
      loading.value = false;
    }
  }
  onMounted(load);
  return { products, loading, error, load };
}
