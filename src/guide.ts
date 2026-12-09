import { marked } from 'marked'
import gdd from '../GDD.md?raw'
const documents = import.meta.glob<string>('../docs/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const pages: Record<string, string> = {
  architecture: 'Architecture',
  gameplay: 'Gameplay',
  'content-engine': 'Content engine',
  production: 'Art & audio',
  delivery: 'Delivery plan',
  release: 'QA & release',
  gdd: 'Original GDD',
}
const nav = document.querySelector('.guide-nav')!
for (const [id, name] of Object.entries(pages)) {
  const link = document.createElement('a')
  link.href = '#' + id
  link.textContent = name
  nav.append(link)
}
function render() {
  const hash = location.hash.slice(1)
  const id = Object.hasOwn(pages, hash) ? hash : 'architecture'
  const article = document.querySelector('article')!
  const source = id === 'gdd' ? gdd : documents['../docs/' + id + '.md']
  article.innerHTML = marked.parse(source, { async: false })
  for (const a of article.querySelectorAll('a[href$=".md"]')) {
    const target = a.getAttribute('href')?.split('/').pop()?.replace(/\.md$/, '')
    if (target && pages[target]) a.setAttribute('href', '#' + target)
  }
  for (const a of nav.querySelectorAll('a')) {
    if (a.hash === '#' + id) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  document.title = pages[id] + ' · Elves on Strike! Field Guide'
}
window.addEventListener('hashchange', () => {
  render()
  window.scrollTo(0, 0)
})
render()
