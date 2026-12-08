import '../assets/navigation-editoriale.css';

const marks={
 films:'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm6 4 5 3-5 3Z',
 edit:'M12 5H5v14h14v-7m-9 3 3-.8 7-7-2.2-2.2-7 7-.8 3Z',
 external:'M13 5h6v6m0-6-8 8m6 0v6H5V7h6',
 page:'M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5',
};
type Link={href:string,label:string,icon:keyof typeof marks,external?:boolean};

export function EditorialLinks({label,links}:{label:string,links:Link[]}){
 return <nav className="contact-feature contact-feature--stacked am-editorial-links" aria-label={label}>
  {links.map(({href,label,icon,external})=><a href={href} key={href} target={external?'_blank':undefined} rel={external?'noopener noreferrer':undefined}>
    <svg className="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><path d={marks[icon]}/></svg>
    <span>{label}{external&&<span className="am-sr-only"> (nouvel onglet)</span>}</span>
    <svg className="contact-feature-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d={external?'M7 17 17 7m-8 0h8v8':'M5 12h13m-4-4 4 4-4 4'}/></svg>
  </a>)}
 </nav>;
}
