import { fileURLToPath, URL } from 'node:url'

export default {
  turbopack: {
    root: fileURLToPath(new URL('.', import.meta.url))
  }
}
