import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

// A personal API token from Unpause (Settings → API & AI assistants). Requests
// act as the person who created it, with their permissions; "read" tokens
// only read.
export class UnpauseApi implements ICredentialType {
	name = 'unpauseApi';

	displayName = 'Unpause API';

	icon: Icon = { light: 'file:unpause.svg', dark: 'file:unpause.svg' };

	documentationUrl = 'https://github.com/Aryan012334/UNPAUSE';

	properties: INodeProperties[] = [
		{
			displayName: 'Instance URL',
			name: 'url',
			type: 'string',
			default: '',
			placeholder: 'https://unpause.example.org',
			description: 'Address of your Unpause instance, without a trailing slash',
			required: true,
		},
		{
			displayName: 'API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			placeholder: 'fp_…',
			description:
				'Personal API token from Settings → API & AI assistants. Use a write token to create pages and records or to register the trigger’s webhook.',
			required: true,
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.url.replace(/\\/+$/, "")}}',
			url: '/api/tokens',
			method: 'GET',
		},
	};
}
