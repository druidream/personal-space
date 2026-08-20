import { startApp } from '../app/main.ts'

const root = document.querySelector<HTMLDivElement>('#app')

if (!root) {
  throw new Error('Missing #app root')
}

startApp(root)
