import { defineLayout } from '@directus/extensions-sdk';
import { defineComponent } from 'vue';
import LayoutComponent from './layout.vue';

const EmptySlot = defineComponent({ template: '<span />' });

export default defineLayout({
	id: 'site-manage',
	name: '站点管理',
	icon: 'public',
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
