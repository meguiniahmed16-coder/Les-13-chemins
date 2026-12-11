import type {ReactNode} from 'react';
import '../assets/navigation-editoriale.css';

const marks={
 films:'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm6 4 5 3-5 3Z',
 edit:'M12 5H5v14h14v-7m-9 3 3-.8 7-7-2.2-2.2-7 7-.8 3Z',
 external:'M13 5h6v6m0-6-8 8m6 0v6H5V7h6',
 page:'M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5',
 book:'M4 5.5c2.8-.9 5.4 0 8 1.8v12c-2.6-1.8-5.2-2.7-8-1.8zm16 0c-2.8-.9-5.4 0-8 1.8v12c2.6-1.8 5.2-2.7 8-1.8z',
 craft:'M20 5c-8 0-14 3-14 9a4 4 0 0 0 4 4c6 0 9-6 10-13ZM4 21l9-9',
 photo:'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M16 8h.1',
};
export type EditorialIconName=keyof typeof marks;
type Link={href:string,label:string,icon:EditorialIconName,external?:boolean,newTab?:boolean,meta?:ReactNode};

export function EditorialMark({icon}:{icon:EditorialIconName}){
 return <svg className="contact-feature-mark" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d={marks[icon]}/></svg>;
}
export function EditorialLink({href,label,icon,external,newTab=external,meta}:Link){
 return <a className={meta?'contact-feature-with-meta':undefined} href={href} target={newTab?'_blank':undefined} rel={newTab?'noopener noreferrer':undefined}>
    <EditorialMark icon={icon}/>
    <span>{label}{newTab&&<span className="am-sr-only"> (nouvel onglet)</span>}</span>
    {meta}
    <svg className="contact-feature-arrow" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d={external?'M7 17 17 7m-8 0h8v8':'M5 12h13m-4-4 4 4-4 4'}/></svg>
  </a>;
}
export function EditorialLinks({label,links}:{label:string,links:Link[]}){
 return <nav className="contact-feature contact-feature--stacked am-editorial-links" aria-label={label}>
  {links.map(link=><EditorialLink key={link.href} {...link}/>)}
 </nav>;
}
