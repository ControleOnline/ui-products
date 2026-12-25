import * as actions from '@controleonline/ui-default/src/store/default/actions';
import * as getters from '@controleonline/ui-default/src/store/default/getters';
import mutations from '@controleonline/ui-default/src/store/default/mutations';

// Purchase suggestion rows (ui-products#76). The page loads /products/auto-manage/purchasing-suggestion
// (not a hydra collection) and hands the flattened rows to DefaultTable as controlled data.
export default {
  namespaced: true,
  state: {
    offline: false,
    item: {},
    items: [],
    resourceEndpoint: 'products/auto-manage/purchasing-suggestion',
    isLoading: false,
    error: '',
    totalItems: 0,
    summary: {},
    messages: [],
    message: {},
    filters: {},
    columns: [
      { name: 'productName', label: 'Produto', align: 'left', sortable: false, filter: false, editable: false },
    ],
  },
  actions,
  getters,
  mutations,
};
