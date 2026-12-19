import { defineLayout } from '@directus/extensions-sdk';
import { defineComponent } from 'vue';
import LayoutComponent from './layout.vue';

const EmptySlot = defineComponent({ template: '<span />' });

export default defineLayout({
	id: 'media-library',
	name: '媒体库（设计版）',
	icon: 'photo_library',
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
