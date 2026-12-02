import react from '@vitejs/plugin-react'
import { load } from 'js-yaml'
import { readFileSync } from 'node:fs'
import { URL, fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import svgr from 'vite-plugin-svgr'

function scheduleImportSchema() {
  const file = new URL('../../config/crd/bases/chaos-mesh.org_schedules.yaml', import.meta.url)
  const crd = load(readFileSync(file, 'utf8')) as {
    spec: {
      versions: {
        name: string
        schema: { openAPIV3Schema: { properties: { spec: { properties: Record<string, unknown> } } } }
      }[]
    }
  }
  const spec = crd.spec.versions.find(({ name }) => name === 'v1alpha1')!.schema.openAPIV3Schema.properties.spec
  delete spec.properties.workflow
  return JSON.stringify(spec, (key, value) =>
    key === 'description' || key.startsWith('x-kubernetes-') ? undefined : value,
  )
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: './',
    define: { __CHAOS_SCHEDULE_SPEC__: scheduleImportSchema() },
    legacy: {
      // react-ace exposes its components through CommonJS default exports.
      inconsistentCjsInterop: true,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    plugins: [react(), svgr()],
    build: {
      target: ['chrome107', 'edge107', 'firefox104', 'safari16'],
    },
    server: {
      proxy: {
        '/api': {
          target: env.VITE_API_BASE_URL,
        },
      },
    },
  }
})
