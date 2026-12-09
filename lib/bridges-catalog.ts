import catalog from './catalogo-oficial.json'
import type {Product} from './shop'

export const bridgesCatalog = catalog as Product[]
export const goldColors = ['Ouro amarelo','Ouro branco','Ouro rosé']
export const styles = [
  {id:'abaulado',name:'Abaulado tradicional',sample:'alianca-bs03'},
  {id:'perfil-reto',name:'Perfil reto',sample:'alianca-bs16'},
  {id:'meia-cana',name:'Meia cana',sample:'catalogo-mc02'},
  {id:'chanfrado',name:'Chanfrado',sample:'alianca-bs22'},
  {id:'concavo',name:'Côncavo',sample:'alianca-bs27'},
  {id:'abauladas-com-detalhes',name:'Abauladas com detalhes',sample:'alianca-ep44'},
  {id:'aneis',name:'Anéis',sample:'catalogo-ane03'},
  {id:'aneis-solitarios',name:'Anéis solitários',sample:'anel-sol04'}
]
