import InnerPage from '../../pf-inner';
export async function generateMetadata({params}){const {slug}=await params;return {title:slug.replace(/-/g,' ')+' | Pinnacle Foils Limited'}}
export default async function ProductDetail({params}){const {slug}=await params;return <InnerPage kind="product" slug={slug}/>}
