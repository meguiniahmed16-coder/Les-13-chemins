import {getStore} from '@netlify/blobs';
import {createCardHandler,publishedCardMetadata} from './blog-share-core.mjs';
const store=()=>getStore({name:'tda-blog-share-v1',consistency:'strong'});
export const readPublishedCard=id=>publishedCardMetadata(store(),id);
export default createCardHandler({store});
