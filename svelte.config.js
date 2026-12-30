import adapter from '@sveltejs/adapter-static';
import preprocess from 'svelte-preprocess';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const staticAdapter = adapter({ pages: 'build', assets: 'build', fallback: 'index.html' });
const lambdaDir = '.svelte-kit/lambda';

// VITE_REGION=mu is the Mauritius edition; anything else is the UK site.
const mauritius = process.env.VITE_REGION === 'mu';
// where `python -m jobapi.devserver` listens
const localApi = process.env.LOCAL_API || `http://127.0.0.1:${mauritius ? 8795 : 8787}`;
// The UK agent by default, so UK development needs no Anthropic credentials. Mauritius
// development only ever talks to the local backend, never to the live agent.
const liveAgent = 'https://jobs.orbbits.io';
const agentApi = process.env.AGENT_API || (mauritius ? localApi : '');
if (mauritius && /orbbits\.io/i.test(agentApi))
	throw new Error('The Mauritius edition must not use the live agent. Unset AGENT_API.');

const siteAdapter = {
	name: 'orbbits-site',
	async adapt(builder) {
		await staticAdapter.adapt(builder);
		builder.rimraf(lambdaDir);
		builder.writeServer(`${lambdaDir}/server`);
		builder.copy('scripts/ssr-lambda.mjs', `${lambdaDir}/handler.mjs`);
		if (mauritius) {
			// the renderer's default address is the UK site; Mauritius has only the local one
			const handler = readFileSync(`${lambdaDir}/handler.mjs`, 'utf8');
			writeFileSync(
				`${lambdaDir}/handler.mjs`,
				handler.replace('https://jobs.orbbits.io', 'http://localhost:3001')
			);
		}
		for (const file of readdirSync('build')) {
			if (file !== 'index.html' && /^[a-z]+\.html$/.test(file)) {
				builder.copy(`build/${file}`, `${lambdaDir}/shells/${file}`);
			}
		}
		writeFileSync(`${lambdaDir}/package.json`, '{"type":"module"}\n');
		writeFileSync(
			`${lambdaDir}/manifest.js`,
			`export const manifest = ${builder.generateManifest({ relativePath: './server' })};\n`
		);
	}
};

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://github.com/sveltejs/svelte-preprocess
	// for more information about preprocessors
	preprocess: [preprocess({})],

	kit: {
		// CloudFront serves assets from S3 and routes pages to the SvelteKit renderer.
		adapter: siteAdapter,
		// robots.txt and the web manifest name the site they belong to
		files: { assets: mauritius ? 'static-mu' : 'static' },
		prerender: { default: false },

		vite: {
			server: {
				proxy: {
					// The chat agent: by default the deployed one, so local development needs no
					// Anthropic credentials. It only answers requests from the site's origin, so
					// the proxy presents that. Set AGENT_API=http://127.0.0.1:8787 to use the local
					// dev server instead (which calls Claude with this machine's ANTHROPIC_API_KEY).
					// Listed before '/api' so it wins.
					'/api/agent': {
						target: agentApi || liveAgent,
						changeOrigin: true,
						configure: (proxy) => {
							if (!agentApi)
								proxy.on('proxyReq', (req) => req.setHeader('origin', liveAgent));
						}
					},
					// the same paths CloudFront routes in production, served by
					// `python -m jobapi.devserver` in the backend repo
					'/api': { target: localApi, changeOrigin: false },
					'/data': { target: process.env.BOARD_ORIGIN || localApi, changeOrigin: false },
					'/static': { target: localApi, changeOrigin: false }
				}
			}
		}

		// hydrate the <div id="svelte"> element in src/app.html
		// target: '#svelte'
	}
};

export default config;
