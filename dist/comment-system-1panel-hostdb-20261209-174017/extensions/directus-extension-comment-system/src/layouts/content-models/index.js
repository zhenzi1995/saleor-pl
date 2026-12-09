import { defineLayout } from '@directus/extensions-sdk';
import { defineComponent } from 'vue';
import LayoutComponent from '../../modules/content-models/page.vue';

const EmptySlot = defineComponent({ template: '<span />' });

export default defineLayout({
	id: 'content-models',
	name: 'AI生成',
	icon: 'auto_awesome',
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
