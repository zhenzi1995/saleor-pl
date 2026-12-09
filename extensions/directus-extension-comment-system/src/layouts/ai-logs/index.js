import { defineLayout } from '@directus/extensions-sdk';
import { defineComponent } from 'vue';
import LayoutComponent from '../../modules/ai-logs/page.vue';

const EmptySlot = defineComponent({ template: '<span />' });

export default defineLayout({
	id: 'ai-logs',
	name: 'AI运行记录',
	icon: 'history',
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
