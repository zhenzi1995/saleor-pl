import { defineLayout } from '@directus/extensions-sdk';
import { defineComponent } from 'vue';
import LayoutComponent from './layout.vue';

const EmptySlot = defineComponent({ template: '<span />' });

export default defineLayout({
  id: 'content-types',
  name: '内容类型（设计版）',
  icon: 'category',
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
