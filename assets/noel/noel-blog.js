(() => {
 const star = '<svg aria-hidden="true" viewBox="0 0 30 30" fill="none"><path fill="currentColor" d="M15 0c.8 9.8 4 13 13 15-9 2-12.2 5.2-13 15-.8-9.8-4-13-13-15C11 13 14.2 9.8 15 0Z"/><circle cx="24" cy="5" r="1.2" fill="#b09364"/><circle cx="6" cy="24" r="1" fill="#b09364"/></svg>';
 const twig = `<svg class="noel-extra noel-branche" aria-hidden="true" viewBox="0 0 130 62">
 <path d="M124 15C96 17 74 31 39 52M91 24 48 10" fill="none" stroke="#88764a" stroke-width="1.25" stroke-linecap="round"/>
 <path fill="#355b46" d="M91 23C79 23 73 17 66 20Q67 14 56 13Q58 8 45 4Q59 2 65 6Q69 3 73 0Q80 8 87 7Q85 14 91 23ZM86 27Q79 28 76 41Q72 38 66 43Q68 48 58 47Q55 52 43 58Q48 48 44 45Q53 41 50 35Q63 34 61 29Q73 31 86 27ZM99 19Q91 14 94 9Q102 10 104 3Q110 8 121 3Q115 9 120 12Q110 13 107 17Q104 15 99 19Z"/>
 <path d="m49 7 39 15M48 53q21-19 34-23m15-13 22-11" fill="none" stroke="#82a085" stroke-width="1" stroke-linecap="round"/>
 <g fill="#a24947" stroke="#793b3c" stroke-width=".6"><circle cx="89" cy="24" r="5.2"/><circle cx="98" cy="22" r="4.3"/><circle cx="94" cy="30" r="4.2"/></g><g fill="#e1a099"><circle cx="87.5" cy="22.4" r="1"/><circle cx="97" cy="20.7" r=".7"/></g>
 </svg>`;
 const insert = (node, where, html) => node?.insertAdjacentHTML(where,html);
 const header = document.querySelector('.paper>header') || document.querySelector('.author-orientation');
 insert(header,'afterbegin',`<div aria-hidden="true" class="noel-extra noel-fronton">${star}</div>${twig}`);
 insert(document.querySelector('.paper>.text'),'beforebegin',`<div aria-hidden="true" class="noel-extra noel-marque-page">${star}</div>`);
 const ornaments = `<svg class="noel-extra noel-boules" aria-hidden="true" viewBox="0 0 125 54">
 <g fill="none" stroke="#a78b59" stroke-width=".8"><path d="M23 2v17M51 0v9m-3 5q3-6 6 0M20 21q3-6 6 0"/><path d="M2 3c19 7 38 5 54 0" opacity=".65"/></g>
 <circle fill="#a3534e" cx="23" cy="32" r="10.5"/><path d="M13 31q9 6 20 0m-18 6q9 4 16 0" fill="none" stroke="#e9c895" stroke-width=".9"/><rect x="20" y="20" width="6" height="3" rx="1" fill="#b79859"/>
 <circle fill="#c6a461" cx="51" cy="22" r="7.5"/><path d="M44 21q6 5 14 0m-11 6q4 2 8 0" stroke="#f7e7bc" fill="none" stroke-width=".8"/><rect x="48.7" y="13" width="4.6" height="2.8" rx=".8" fill="#8f7244"/>
 <path fill="#ae8d53" d="M76 17q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Zm22 15q1 4 5 5-4 1-5 5-1-4-5-5 4-1 5-5Zm14-22q1 3 5 4-4 1-5 4-1-3-5-4 4-1 5-4Z"/>
 </svg>`;
 const snow = `<svg class="noel-extra noel-neige-bandeau" aria-hidden="true" viewBox="0 0 600 18" preserveAspectRatio="none"><path fill="#c4d5d3" opacity=".65" d="M0 10Q9 5 19 8T48 7Q66 9 80 7T113 8Q147 7 171 10Q195 7 226 8T267 8Q301 10 323 7T367 8Q394 11 420 8T462 8Q484 10 505 7T550 8Q573 6 600 10L600 15Q578 12 563 14T523 13Q498 14 483 12T438 14Q402 12 387 15T350 13Q310 14 294 13T248 14Q228 11 208 13T166 14Q131 15 109 13T70 14Q45 12 30 14T0 15Z"/><path fill="#fdfcf4" d="M0 8Q7 3 18 5T47 4Q62 5 81 4T110 5Q133 3 171 7Q196 4 226 5T266 4Q295 6 322 4T367 5Q394 8 421 5T461 5Q483 7 505 4T550 5Q574 3 600 7L600 12Q578 9 563 11T523 10Q498 11 483 9T438 11Q407 9 387 12T350 10Q310 11 294 10T248 11Q228 8 208 10T166 11Q133 13 109 10T70 11Q45 9 30 11T0 12Z"/></svg>`;
 const band=document.querySelector('.paper .visages');
 insert(band,'afterbegin',ornaments+snow+twig);
 if(band && 'IntersectionObserver' in window){
   const observer=new IntersectionObserver(([entry])=>{
     if(!entry.isIntersecting) return;
     band.classList.add('noel-depot-vu');
     observer.disconnect();
   },{threshold:.12});
   observer.observe(band);
 }
})();
