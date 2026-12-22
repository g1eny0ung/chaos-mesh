import react from '@vitejs/plugin-react'
import { load } from 'js-yaml'
import { readFileSync } from 'node:fs'
import { URL, fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

function importSchemas() {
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
  // The Schedule CRD also embeds Workflow. Only bundle the additional node schema
  // that is not already available through the experiment fields.
  const { workflow, ...experiments } = spec.properties
  const { properties } = workflow as {
    properties: { templates: { items: { properties: { statusCheck: unknown } } } }
  }
  const stripDescriptions = (schema: unknown) =>
    JSON.stringify(schema, (key, value) =>
      key === 'description' || key.startsWith('x-kubernetes-') ? undefined : value,
    )
  return {
    __CHAOS_SCHEDULE_SPEC__: stripDescriptions({ ...spec, properties: experiments }),
    __CHAOS_STATUS_CHECK_SPEC__: stripDescriptions(properties.templates.items.properties.statusCheck),
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: './',
    define: importSchemas(),
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        // React Flow only needs the compiler cache hook built into React 19.
        'react-compiler-runtime': 'react/compiler-runtime',
      },
    },
    plugins: [react()],
    build: {
      target: ['chrome107', 'edge107', 'firefox104', 'safari16'],
      rolldownOptions: {
        output: {
          codeSplitting: {
            // Keep editor-only dependencies in their lazy routes.
            groups: [
              { name: 'react', tags: ['$initial'], test: /node_modules\/(react|react-dom|react-router|react-intl)\// },
              { name: 'mui', tags: ['$initial'], test: /node_modules\/@mui\// },
              { name: 'forms', tags: ['$initial'], test: /node_modules\/(react-hook-form|@hookform\/resolvers|zod)\// },
              { name: 'vendor', tags: ['$initial'], test: /node_modules\// },
              // Lazy pages can import shared app code without preloading the entry script again.
              { name: 'app', tags: ['$initial'], test: /\/src\// },
            ],
          },
        },
      },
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
