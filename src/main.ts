import '../app/publication/auxiliary.css'

const root=document.querySelector<HTMLDivElement>('#app')
if(!root)throw new Error('Missing #app root')

const isBookRoute=()=>/^#\/books(?:[/?]|$)/.test(location.hash)
const legacy=isBookRoute()
window.addEventListener('hashchange',()=>{if(isBookRoute()!==legacy)location.reload()})
if(legacy)void import('../app/main.ts').then(({startApp})=>startApp(root))
else void import('../app/publication/product.ts').then(({startProduct})=>startProduct(root))
