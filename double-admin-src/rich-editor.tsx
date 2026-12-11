import {useEffect,useRef,useState} from 'react';
import {EditorContent,useEditor,NodeViewWrapper,ReactNodeViewRenderer,type NodeViewProps} from '@tiptap/react';
import {Node,mergeAttributes} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {TextStyleKit} from '@tiptap/extension-text-style';
import {TableKit} from '@tiptap/extension-table';
import {docText,imageHTML,safeEditorialHref} from '../blog-content.js';
import '../blog-content.css';
import '../assets/navigation-editoriale.css';
import EditorialLinkDialog,{EditorialLinkNode,freshEditorialLink,type EditorialLinkData} from './editorial-link';
import './rich-editor.css';
import EditorIcon from './editor-icons';
export type ImageData={src:string;alt:string;caption:string;layout:string;width:number;frame:string;ratio:string;x:number;y:number};
export const freshImage=(src:string):ImageData=>({src,alt:'',caption:'',layout:'full',width:100,frame:'none',ratio:'auto',x:50,y:50});
export async function uploadPhoto(file:File):Promise<ImageData>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Choisis une photo JPEG, PNG ou WebP.');
 if(file.size>25*1024*1024)throw new Error('Choisis une photo de moins de 25 Mo.');
 const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
 try{
  const scale=Math.min(1,2560/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Impossible de préparer cette image.');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Conversion impossible.')),'image/webp',.86));
  if(blob.type!=='image/webp'||blob.size>3*1024*1024)throw new Error('Cette photo est trop volumineuse après préparation. Choisis une version plus petite.');
  const r=await fetch('/api/atelier/media/upload',{method:'POST',credentials:'same-origin',headers:{'content-type':'image/webp'},body:blob,signal:AbortSignal.timeout(60000)});const data=await r.json();if(!r.ok)throw new Error(data.error||'L’image n’a pas pu être enregistrée.');return freshImage(data.src);
 }finally{bitmap.close();}
}
function PhotoView({node,selected}:NodeViewProps){return <NodeViewWrapper className={`rte-photo-node ${selected?'is-selected':''}`} data-layout={node.attrs.layout} style={{width:node.attrs.layout==='full'?'100%':node.attrs.width+'%'}}><div data-drag-handle contentEditable={false} className="rte-drag">↕ Déplacer la photo</div><div contentEditable={false} dangerouslySetInnerHTML={{__html:imageHTML({...node.attrs,layout:'full',width:100},'/api/atelier/media/')}}/><span className="rte-photo-hint" contentEditable={false}>Clique sur la photo pour régler sa présentation</span></NodeViewWrapper>}
const Photo=Node.create({name:'image',group:'block',atom:true,draggable:true,selectable:true,addAttributes(){return Object.fromEntries(Object.entries(freshImage('')).map(([k,v])=>[k,{default:v}]));},parseHTML(){return [{tag:'figure[data-blog-image]'}];},renderHTML({HTMLAttributes}){return ['figure',mergeAttributes(HTMLAttributes,{'data-blog-image':'true'}),['img',{src:'/api/atelier/media/'+String(HTMLAttributes.src).slice(7),alt:HTMLAttributes.alt}]];},addNodeView(){return ReactNodeViewRenderer(PhotoView);}});
export default function RichEditor({value,onChange,disabled,onBusy}:{value:any;onChange:(value:any,body:string)=>void;disabled:boolean;onBusy:(busy:boolean)=>void}){
 const [textColor,setTextColor]=useState('#28392f');const [highlightColor,setHighlightColor]=useState('#fff0a8');
 const [editorial,setEditorial]=useState<{data:EditorialLinkData;editing:boolean}|null>(null);
 const [notice,setNotice]=useState('');const [uploading,setUploading]=useState(false);const picker=useRef<HTMLInputElement>(null);const callback=useRef(onChange);callback.current=onChange;
 const busyCallback=useRef(onBusy);busyCallback.current=onBusy;
 const editor=useEditor({extensions:[StarterKit.configure({heading:{levels:[1,2,3,4]},link:{openOnClick:false,autolink:false,linkOnPaste:false}}),TextAlign.configure({types:['heading','paragraph']}),TextStyleKit,TableKit.configure({table:{resizable:false}}),Photo,EditorialLinkNode],content:value,editable:!disabled,shouldRerenderOnTransaction:true,onUpdate:({editor})=>{const json=editor.getJSON();callback.current(json,docText(json));},editorProps:{attributes:{class:'blog-rich rte-document','aria-label':'Texte du billet',spellcheck:'true'},handlePaste:(_view,event)=>{const files=Array.from(event.clipboardData?.files||[]);if(files.length){void addFiles(files);return true;}const value=event.clipboardData?.getData('text/plain')?.trim()||'';const href=/^(?:https?:\/\/|mailto:|tel:)/i.test(value)&&safeEditorialHref(value);if(!href)return false;const {from,to}=_view.state.selection;const label=_view.state.doc.textBetween(from,to,' ').trim().slice(0,160);setEditorial({data:{...freshEditorialLink(),href,label},editing:false});return true;},handleDrop:(_view,event)=>{const files=Array.from(event.dataTransfer?.files||[]);if(!files.length)return false;void addFiles(files);return true;}}});
 useEffect(()=>{editor?.setEditable(!disabled&&!uploading,false);},[editor,disabled,uploading]);
 useEffect(()=>{if(editor&&JSON.stringify(value)!==JSON.stringify(editor.getJSON()))editor.commands.setContent(value,{emitUpdate:false});},[value,editor]);
 async function addFiles(files:File[]){if(!editor||uploading||disabled)return;setUploading(true);busyCallback.current(true);setNotice('Préparation des photos…');try{for(const file of files.slice(0,12)){const attrs=await uploadPhoto(file);editor.chain().focus().insertContent([{type:'image',attrs},{type:'paragraph'}]).run();}setNotice('Photos ajoutées. Sélectionne une photo pour régler son cadre, sa taille et son placement.');}catch(e){setNotice(e instanceof Error?e.message:'Ajout impossible.');}finally{setUploading(false);busyCallback.current(false);if(picker.current)picker.current.value='';}}
 if(!editor)return <p>Ouverture de l’éditeur…</p>;
 const action=(label:string,run:()=>void,active=false)=><button type="button" className="rte-icon-button" title={label} aria-label={label} aria-pressed={active} disabled={disabled||uploading} onMouseDown={e=>e.preventDefault()} onClick={run}><EditorIcon name={label}/></button>;
 const activeEditorial=editor.isActive('editorialLink');
 function openEditorial(){
  const {from,to}=editor.state.selection;
  const label=editor.state.doc.textBetween(from,to,' ').trim().slice(0,160);
  const href=editor.getAttributes('link').href||'';
  setEditorial({data:activeEditorial?editor.getAttributes('editorialLink') as EditorialLinkData:{...freshEditorialLink(),label,href},editing:activeEditorial});
 }
 function closeEditorial(){setEditorial(null);requestAnimationFrame(()=>{if(!editor.isDestroyed)editor.commands.focus();});}
 function saveEditorial(attrs:EditorialLinkData){
  if(disabled||uploading||!editorial)return false;
  const content={type:'editorialLink',attrs};
  const {selection}=editor.state;
  const bottom=selection.$to,top=selection.$from;
  // A block link next to prose must not split the sentence or eat the selected words.
  const insideText=bottom.depth>0&&bottom.parent.isTextblock&&bottom.parent.content.size>0;
  const whole=top.sameParent(bottom)&&top.parentOffset===0&&bottom.parentOffset===bottom.parent.content.size;
  const accepted=editorial.editing?editor.commands.updateAttributes('editorialLink',attrs):
   insideText&&!whole?editor.commands.insertContentAt(bottom.after(),content):editor.commands.insertContent(content);
  if(accepted)closeEditorial();
  return accepted;
 }
 const image=editor.isActive('image')?editor.getAttributes('image') as ImageData:null;
 const updateImage=(attrs:Partial<ImageData>)=>editor.commands.updateAttributes('image',attrs);
 function movePhoto(direction:number){const {state,view}=editor;const pos=state.selection.from;const node=state.doc.nodeAt(pos);if(node?.type.name!=='image')return;const resolved=state.doc.resolve(pos);const index=resolved.index();const parent=resolved.parent;const neighbour=parent.maybeChild(index+direction);if(!neighbour)return;const target=direction<0?pos-neighbour.nodeSize:pos+neighbour.nodeSize;const tr=state.tr.delete(pos,pos+node.nodeSize).insert(target,node);view.dispatch(tr);view.focus();}
 return <div className="rte-shell">
 <div className="rte-toolbar" role="toolbar" aria-label="Mise en forme du billet">
  <div className="rte-tool-group"><select aria-label="Style du paragraphe" value={editor.isActive('heading')?String(editor.getAttributes('heading').level):'p'} disabled={disabled} onChange={e=>{if(e.target.value==='p')editor.chain().focus().setParagraph().run();else editor.chain().focus().toggleHeading({level:Number(e.target.value) as 1|2|3|4}).run();}}><option value="p">Paragraphe</option><option value="1">Titre principal</option><option value="2">Titre 2</option><option value="3">Titre 3</option><option value="4">Titre 4</option></select><select aria-label="Police" defaultValue="Georgia" onChange={e=>editor.chain().focus().setFontFamily(e.target.value).run()}><option>Georgia</option><option>Arial</option><option>Verdana</option><option value="monospace">Monospace</option></select><select aria-label="Taille du texte" defaultValue="18px" onChange={e=>editor.chain().focus().setFontSize(e.target.value).run()}>{['14px','16px','18px','22px','28px','36px'].map(v=><option key={v}>{v}</option>)}</select></div>
  <div className="rte-tool-group">{action('Gras',()=>editor.chain().focus().toggleBold().run(),editor.isActive('bold'))}{action('Italique',()=>editor.chain().focus().toggleItalic().run(),editor.isActive('italic'))}{action('Souligné',()=>editor.chain().focus().toggleUnderline().run(),editor.isActive('underline'))}{action('Barré',()=>editor.chain().focus().toggleStrike().run(),editor.isActive('strike'))}<label className="rte-color" title="Couleur du texte" style={{borderBottomColor:textColor}}><EditorIcon name="Couleur"/><input type="color" aria-label="Couleur du texte" value={textColor} disabled={disabled||uploading} onInput={e=>{setTextColor(e.currentTarget.value);editor.chain().focus().setColor(e.currentTarget.value).run();}}/></label><label className="rte-color" title="Surligner" style={{borderBottomColor:highlightColor}}><EditorIcon name="Surligner"/><input type="color" aria-label="Couleur du surlignage" value={highlightColor} disabled={disabled||uploading} onInput={e=>{setHighlightColor(e.currentTarget.value);editor.chain().focus().setBackgroundColor(e.currentTarget.value).run();}}/></label></div>
  <div className="rte-tool-group">{(['left','center','right','justify'] as const).map((a,i)=>action(['À gauche','Centrer','À droite','Justifier'][i],()=>editor.chain().focus().setTextAlign(a).run(),editor.isActive({textAlign:a})))}{action('Puces',()=>editor.chain().focus().toggleBulletList().run(),editor.isActive('bulletList'))}{action('Numéros',()=>editor.chain().focus().toggleOrderedList().run(),editor.isActive('orderedList'))}{action('Citation',()=>editor.chain().focus().toggleBlockquote().run(),editor.isActive('blockquote'))}</div>
  <div className="rte-tool-group"><button type="button" className="rte-editorial-tool" onMouseDown={e=>e.preventDefault()} onClick={openEditorial} disabled={disabled||uploading}><EditorIcon name="Lien"/>{activeEditorial?'Modifier le lien éditorial':'Insérer un lien'}</button>{activeEditorial&&<button type="button" onClick={()=>editor.chain().focus().deleteSelection().run()} disabled={disabled||uploading}>Retirer le lien éditorial</button>}{action('Photo dans le texte',()=>picker.current?.click())}{action('Tableau',()=>editor.chain().focus().insertTable({rows:3,cols:2,withHeaderRow:true}).run())}{action('Séparateur',()=>editor.chain().focus().setHorizontalRule().run())}{action('Effacer le format',()=>editor.chain().focus().unsetAllMarks().clearNodes().run())}{action('Annuler',()=>editor.chain().focus().undo().run())}{action('Rétablir',()=>editor.chain().focus().redo().run())}</div>
 </div>
 {editor.isActive('table')&&<div className="rte-table-tools">{action('Ajouter une ligne',()=>editor.chain().focus().addRowAfter().run())}{action('Ajouter une colonne',()=>editor.chain().focus().addColumnAfter().run())}{action('Supprimer la ligne',()=>editor.chain().focus().deleteRow().run())}{action('Supprimer la colonne',()=>editor.chain().focus().deleteColumn().run())}{action('Supprimer le tableau',()=>editor.chain().focus().deleteTable().run())}</div>}
 {image&&<div className="rte-image-settings"><strong>Présentation de la photo</strong><div className="rte-image-grid"><label>Placement<select value={image.layout} onChange={e=>updateImage({layout:e.target.value,width:['left','right'].includes(e.target.value)?50:image.width})}><option value="full">Toute la largeur</option><option value="center">Centrée</option><option value="left">À gauche du texte</option><option value="right">À droite du texte</option></select></label><label>Largeur {image.width}%<input type="range" min="25" max="100" value={image.width} onChange={e=>updateImage({width:Number(e.target.value),layout:image.layout==='full'?'center':image.layout})}/></label><label>Cadre<select value={image.frame} onChange={e=>updateImage({frame:e.target.value})}><option value="none">Sans cadre</option><option value="thin">Cadre fin</option><option value="paper">Cadre avec marge</option></select></label><label>Format<select value={image.ratio} onChange={e=>updateImage({ratio:e.target.value})}><option value="auto">Photo entière</option><option value="square">Carré</option><option value="landscape">Paysage 16:9</option><option value="portrait">Portrait 3:4</option></select></label><label>Légende<input value={image.caption} maxLength={500} onChange={e=>updateImage({caption:e.target.value})}/></label><label>Description de l’image<input value={image.alt} maxLength={500} onChange={e=>updateImage({alt:e.target.value})}/></label>{image.ratio!=='auto'&&<><label>Cadrage horizontal<input type="range" min="0" max="100" value={image.x} onChange={e=>updateImage({x:Number(e.target.value)})}/></label><label>Cadrage vertical<input type="range" min="0" max="100" value={image.y} onChange={e=>updateImage({y:Number(e.target.value)})}/></label></>}</div><div className="rte-image-actions">{action('Monter la photo',()=>movePhoto(-1))}{action('Descendre la photo',()=>movePhoto(1))}{action('Retirer la photo',()=>editor.chain().focus().deleteSelection().run())}</div></div>}
 <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={e=>void addFiles(Array.from(e.target.files||[]))}/>
 {editorial&&<EditorialLinkDialog initial={editorial.data} editing={editorial.editing} onClose={closeEditorial} onSave={saveEditorial}/>}
 <EditorContent editor={editor}/>{notice&&<p role="status" className="rte-status">{notice}</p>}
 </div>;
}
