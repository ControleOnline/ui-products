import * as actions from '@controleonline/ui-default/src/store/default/actions';
import * as getters from '@controleonline/ui-default/src/store/default/getters';
import mutations from '@controleonline/ui-default/src/store/default/mutations';

// Stock movement history (ui-products#76): order_products read with the inventory filters of
// api-platform-orders#77. Own store so the DefaultTable of the history never touches the
// order_products store used by the order screens. The page renders its columns
// (presentationColumns) because type/date/location depend on the order of each row.
export default {
  namespaced: true,
  state: {
    offline: false,
    item: {},
    items: [],
    resourceEndpoint: 'order_products',
    isLoading: false,
    error: '',
    totalItems: 0,
    summary: {},
    messages: [],
    message: {},
    filters: {},
    columns: [
      { name: 'id', label: 'ID', align: 'left', isIdentity: true, sortable: false, filter: false, editable: false },
      { name: 'product', label: 'Produto', align: 'left', sortable: false, filter: false, editable: false,
        format: value => value?.product || value?.name || '' },
      { name: 'quantity', label: 'Quantidade', align: 'right', sortable: false, filter: false, editable: false },
    ],
  },
  actions,
  getters,
  mutations,
};
