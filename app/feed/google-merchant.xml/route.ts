import {GET as feed} from '../../google-merchant.xml/route'
export const dynamic='force-dynamic'
export async function GET(){return feed()}
