import { defineModule } from '@directus/extensions-sdk';
import ContentModelsPage from './page.vue';

export default defineModule({
	id: 'content-models',
	name: 'AI生成',
	icon: 'auto_awesome',
	routes: [
		{
			path: '',
			name: 'content-models',
			component: ContentModelsPage,
		},
	],
	preRegisterCheck: (user) => Boolean(user?.admin_access),
});
