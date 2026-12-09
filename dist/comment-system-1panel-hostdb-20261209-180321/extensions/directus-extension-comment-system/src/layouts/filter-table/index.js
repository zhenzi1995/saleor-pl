import { defineLayout } from '@directus/extensions-sdk';
import { defineComponent } from 'vue';
import LayoutComponent from './layout.vue';

const EmptySlot = defineComponent({ template: '<span />' });

export default defineLayout({
  id: 'filter-table',
  name: '筛选表格',
  icon: 'filter_list',
  component: LayoutComponent,
  slots: {
    options: EmptySlot,
    sidebar: EmptySlot,
    actions: EmptySlot,
  },
  setup() {
    return {};
  },
});
