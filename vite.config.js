import { defineConfig } from 'vite'

const server = {
  host: '0.0.0.0',
  port: 3000,
  strictPort: true,
  allowedHosts: ['app--elf-bowling--jovermier-apps.jovermier.innovativeprospects.com'],
}
export default defineConfig({
  server,
  preview: server,
  build: { rolldownOptions: { input: ['index.html', 'guide.html'] } },
})
