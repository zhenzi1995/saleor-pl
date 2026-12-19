import { defineLayout } from '@directus/extensions-sdk';
import { defineComponent } from 'vue';
import LayoutComponent from './layout.vue';

const EmptySlot = defineComponent({ template: '<span />' });

export default defineLayout({
	id: 'content-texts',
	name: '文本库（设计版）',
	icon: 'notes',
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
