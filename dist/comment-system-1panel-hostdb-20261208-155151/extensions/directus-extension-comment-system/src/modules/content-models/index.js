import { defineModule } from '@directus/extensions-sdk';
import ContentModelsPage from './page.vue';

export default defineModule({
	id: 'content-models',
	name: '内容模型',
	icon: 'schema',
	routes: [
		{
			path: '',
			name: 'content-models',
			component: ContentModelsPage,
		},
	],
	preRegisterCheck: (user) => Boolean(user?.admin_access),
});
