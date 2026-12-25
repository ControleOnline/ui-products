import {app_type} from '@appType';
import Products from '@controleonline/ui-products/src/react/pages/MercadoLivreCompetitionPage/ProductsWithCompetitionAlert';
import Categories from '@controleonline/ui-products/src/react/pages/Categories';
import CustomizeScreen from '@controleonline/ui-products/src/react/pages/CustomizeScreen';
import ProductDetails from '@controleonline/ui-products/src/react/pages/ProductDetails';
import Inventories from '@controleonline/ui-products/src/react/pages/Inventories';
import InventoryDetail from '@controleonline/ui-products/src/react/pages/InventoryDetail';
import InventoryMovements from '@controleonline/ui-products/src/react/pages/InventoryMovements';
import PurchaseSuggestions from '@controleonline/ui-products/src/react/pages/PurchaseSuggestions';
import FullSuggestions from '@controleonline/ui-products/src/react/pages/FullSuggestions';
import PurchaseForm from '@controleonline/ui-products/src/react/pages/PurchaseForm';
import MercadoLivreAutoPricingPage from '@controleonline/ui-products/src/react/pages/MercadoLivreAutoPricingPage';
import MercadoLivreCompetitionPage from '@controleonline/ui-products/src/react/pages/MercadoLivreCompetitionPage';
import { ALL_PRODUCTS_SENTINEL_ID } from '@controleonline/ui-products/src/react/constants/categorySentinels';

const isPosApp = String(app_type || '').toUpperCase() === 'POS';
const normalizeNumericParam = value => String(value || '').replace(/\D+/g, '') || undefined;
const normalizeCatalogContext = value =>
  String(value || 'products').trim().toLowerCase() === 'supplies'
    ? 'supplies'
    : 'products';
const getCatalogEntityLabel = context =>
  normalizeCatalogContext(context) === 'supplies' ? 'Insumos' : 'Produtos';
const getCatalogCategoryLabel = context =>
  normalizeCatalogContext(context) === 'supplies'
    ? 'Categorias de Insumo'
    : 'Categorias';
const getSupplyTypeLabel = value => {
  const normalizedValue = String(value || '').trim().toLowerCase();
  if (normalizedValue === 'feedstock') return 'Matéria-prima';
  if (normalizedValue === 'component') return 'Componente operacional';
  if (normalizedValue === 'package') return 'Embalagem';
  return 'Insumo';
};
const getProductDetailsTitle = route => {
  const context = normalizeCatalogContext(route.params?.context);
  const supplyType = route.params?.initialProductType || route.params?.typeFilter;
  const entityLabel = context === 'supplies' ? getSupplyTypeLabel(supplyType) : 'Produto';
  return route.params?.ProductId ? `Editar ${entityLabel}` : `Adicionar ${entityLabel}`;
};
const resolveInteractionMode = route =>
  route.params?.interactionMode ||
  (app_type === 'MANAGER' ? 'manager' : 'pdv');
const buildCategoryFallbackParams = route => ({
  store: 'category',
  context: normalizeCatalogContext(route.params?.context),
  interactionMode: resolveInteractionMode(route),
});
const buildProductsFallbackParams = route => {
  const context = normalizeCatalogContext(route.params?.context);
  const params = {
    categoryId:
      route.params?.categoryId ||
      (context === 'supplies' ? ALL_PRODUCTS_SENTINEL_ID : undefined),
    store: 'products',
    context,
    interactionMode: resolveInteractionMode(route),
  };

  if (context === 'supplies') {
    params.typeFilter =
      route.params?.typeFilter ||
      route.params?.initialProductType ||
      'feedstock';
    params.initialProductType = params.typeFilter;
    params.showBottomCart = false;
  }

  return params;
};
const buildProductsBackFallback = route => ({
  resetRoutes: [
    {
      name: 'CategoriesPage',
      params: buildCategoryFallbackParams(route),
    },
  ],
});
const buildProductDetailsBackFallback = route => ({
  resetRoutes: [
    {
      name: 'CategoriesPage',
      params: buildCategoryFallbackParams(route),
    },
    {
      name: 'ProductsPage',
      params: buildProductsFallbackParams(route),
    },
  ],
});
const buildCategoriesBackFallback = () => ({
  resetRoutes: [{ name: 'HomePage' }],
});

const ordersRoutes = [
  {
    name: 'ProductsPage',
    component: Products,
    path: 'products-page/:categoryId?',
    options: ({ route }) => ({
      headerShown: true,
      headerBackVisible: true,
      headerBackFallback: () => buildProductsBackFallback(route),
      title: getCatalogEntityLabel(route.params?.context),
      showBottomCart: isPosApp,
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    }),
    initialParams: { store: 'products', categoryId: ALL_PRODUCTS_SENTINEL_ID },
  },
  {
    name: 'ProductDetails',
    component: ProductDetails,
    path: {
      path: 'product-details/:ProductId?',
      parse: {
        ProductId: normalizeNumericParam,
      },
    },
    options: ({ route }) => ({
      headerShown: true,
      headerBackVisible: true,
      headerBackFallback: () => buildProductDetailsBackFallback(route),
      title: getProductDetailsTitle(route),
    }),
    initialParams: { store: 'products' },
  },
  {
    name: 'ProductDetailsModal',
    component: ProductDetails,
    path: {
      path: 'product-details-modal/:ProductId?',
      parse: {
        ProductId: normalizeNumericParam,
      },
    },
    options: ({ route }) => ({
      headerShown: true,
      headerBackVisible: true,
      presentation: 'modal',
      title: getProductDetailsTitle(route),
    }),
    initialParams: { store: 'products' },
  },
  {
    name: 'CategoriesPage',
    component: Categories,
    path: {
      path: 'categories-page/:categoryId?',
      parse: {
        categoryId: normalizeNumericParam,
      },
    },
    options: ({ route }) => ({
      headerShown: true,
      headerBackVisible: true,
      headerBackFallback: buildCategoriesBackFallback,
      title: getCatalogCategoryLabel(route.params?.context),
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    }),
    initialParams: { store: 'category' },
  },
  {
    name: 'CustomizeScreen',
    component: CustomizeScreen,
    options: {
      headerShown: false,
      showBottomCart: false,
      presentation: 'transparentModal',
      animation: 'fade',
      contentStyle: {backgroundColor: 'transparent'},
    },
    initialParams: { store: 'products' },
  },
  {
    name: 'InventoriesPage',
    component: Inventories,
    options: {
      headerShown: true,
      headerBackVisible: true,
      title: 'Locais de estoque',
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    },
    initialParams: { store: 'inventories' },
  },
  {
    name: 'InventoryDetail',
    component: InventoryDetail,
    options: ({ route }) => ({
      headerShown: true,
      headerBackVisible: true,
      title: route.params?.inventory?._isNoInventory
        ? 'Produtos sem local'
        : `Saldos de estoque · ${route.params?.inventory?.inventory || 'Local'}`,
    }),
    initialParams: { store: 'inventories' },
  },
  {
    name: 'InventoryMovements',
    component: InventoryMovements,
    options: {
      headerShown: true,
      headerBackVisible: true,
      title: 'Histórico de movimentações',
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    },
    initialParams: { store: 'inventories' },
  },
  {
    name: 'PurchaseSuggestionsPage',
    component: PurchaseSuggestions,
    options: {
      headerShown: true,
      headerBackVisible: true,
      title: 'Sugestões de compra',
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    },
    initialParams: { store: 'product_inventories' },
  },
  {
    name: 'FullSuggestionsPage',
    component: FullSuggestions,
    options: {
      headerShown: true,
      headerBackVisible: true,
      title: 'Sugestão do Full',
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    },
    initialParams: { store: 'product_inventories' },
  },
  {
    name: 'PurchaseFormPage',
    component: PurchaseForm,
    options: {
      headerShown: true,
      headerBackVisible: true,
      title: 'Registrar Compra',
    },
    initialParams: { store: 'orders' },
  },
  {
    // Mercado Livre automatic pricing settings (ui-products#57): company defaults, or product overrides when
    // opened with ProductId.
    name: 'MercadoLivreAutoPricingPage',
    component: MercadoLivreAutoPricingPage,
    path: {
      path: 'mercado-livre/preco-automatico/:ProductId?',
      parse: {
        ProductId: normalizeNumericParam,
      },
    },
    options: () => ({
      headerShown: true,
      headerBackVisible: true,
      title: global.t?.t('products', 'auto_pricing', 'title'),
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    }),
    initialParams: { store: 'products' },
  },
  {
    // Mercado Livre competition: listings losing to a competitor, with the price to win (ui-products#55).
    name: 'MercadoLivreCompetitionPage',
    component: MercadoLivreCompetitionPage,
    path: 'mercado-livre/concorrencia',
    options: () => ({
      headerShown: true,
      headerBackVisible: true,
      title: global.t?.t('products', 'competition', 'title'),
      showCompanyFilter: true,
      companyFilterMode: 'icon',
    }),
    initialParams: { store: 'products' },
  },
];

export default ordersRoutes;
