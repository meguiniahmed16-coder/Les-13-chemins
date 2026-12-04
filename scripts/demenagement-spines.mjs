export function fixDemenagementBookSpines(html) {
  function one(from,to) {
    if (html.split(from).length !== 2) throw Error('Book-spine patch anchor missing or ambiguous: '+from.slice(0,100));
    html=html.replace(from,to);
  }
  // Existing book generator: world X=depth, Y=height, Z=thickness;
  // the solid, colored spine is on the +X side (camera/shelf opening).
  // Keep the old spatial hit-cell widths separately for accessible tap areas,
  // while defining narrower real thicknesses for all three formats.
  one('w:.095,h:.17,d:.145','w:.035,slot:.136,h:.17,d:.145');
  one('w:.141,h:.23,d:.17','w:.050,slot:.182,h:.23,d:.17');
  one('w:.214,h:.298,d:.215','w:.070,slot:.255,h:.298,d:.215');
  // A fixed front edge (includes spine slab thickness, with banding on its face).
  // Existing shelf levels and lateral positions remain unchanged.
  one('let V=_[ge],ae=T[ge],Se=-2.72,we=R[ge],st=ae-.409;','let V=_[ge],ae=T[ge],Se=-2.64,we=R[ge],st=ae-.409;');
  one('ln=Pt.w+.041,Xt=st+ln/2,Mn=V+.166,hn=.323','ln=Pt.slot,Xt=st+ln/2,Mn=V+.166,hn=.323,visualY=V+Pt.h/2+.011,visualW=Pt.w+.032,visualH=Pt.h+.025');
  one('new gn(ln-.009,hn-.009)','new gn(visualW,visualH)');
  one('Sn.position.set(-2.896,Mn,Xt)','Sn.position.set(-2.893,visualY,Xt)');
  one('new qr(new gn(ln-.02,hn-.023))','new qr(new gn(visualW,visualH))');
  one('oi.position.set(-2.634,Mn,Xt)','oi.position.set(-2.631,visualY,Xt)');
  one('let Ms=c(Se-Pt.d*.12,V+Pt.h/2+.004,Xt)','let Ms=c(Se-Pt.d/2-.008,V+Pt.h/2+.005,Xt)');
  one('Nn.position.set(Se-.022,V+ci.h/2+.003,st+ci.w/2+.001)','Nn.position.set(Se-ci.d/2-.008,V+ci.h/2+.005,st+ci.w/2+.001)');
  // Keep front decoration inside a narrow spine, even on the smallest format.
  one('(Fe-V/2)*.018,.002,.024,.004','(Fe-V/2)*Se.w*.19,.002,.020,.0025');
  return html;
}
