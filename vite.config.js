import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const staticWorker = `
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let response = await env.ASSETS.fetch(request);

    if (response.status === 404 && request.method === 'GET' && request.headers.get('accept')?.includes('text/html')) {
      response = await env.ASSETS.fetch(new Request(new URL('/index.html', request.url), request));
    }

    if (response.headers.get('content-type')?.includes('text/html')) {
      const html = (await response.text()).replaceAll('__SITE_ORIGIN__', url.origin);
      const headers = new Headers(response.headers);
      headers.set('cache-control', 'public, max-age=0, must-revalidate');
      return new Response(html, { status: response.status, headers });
    }

    return response;
  }
};
`;

function sitesStaticOutput() {
  return {
    name: 'sites-static-output',
    apply: 'build',
    async closeBundle() {
      const root = process.cwd();
      const serverDir = resolve(root, 'dist/server');
      const metadataDir = resolve(root, 'dist/.openai');
      await mkdir(serverDir, { recursive: true });
      await mkdir(metadataDir, { recursive: true });
      await writeFile(resolve(serverDir, 'index.js'), staticWorker);
      await copyFile(resolve(root, '.openai/hosting.json'), resolve(metadataDir, 'hosting.json'));

      const indexPath = resolve(root, 'dist/index.html');
      const html = await readFile(indexPath, 'utf8');
      await writeFile(indexPath, html.replaceAll('/assets/', './assets/'));
    },
  };
}

export default defineConfig({
  plugins: [sitesStaticOutput()],
  build: {
    target: 'es2022',
  },
});

