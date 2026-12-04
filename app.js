'use strict';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const frequency=s=>{const m=normalize(s).match(/^(\d+(?:[.,]\d+)?)\s*(mhz)?$/);return m?Number(m[1].replace(',','.')):null};
const parseMeasurement=s=>{const v=s.trim().replace('−','-').replace(',','.');return /^[+-]?\d+(\.\d+)?$/.test(v)?Number(v):NaN};
const fits=(f,r)=>r&&f>=r[0]&&f<=r[1];
function lookup(q,filter,rows){const f=frequency(q),s=normalize(q);return rows.filter(([id,name,mode,ul,dl])=>(filter==='all'||(id.startsWith('B')?'LTE':'NR')===filter)&&(f!==null?fits(f,ul)||fits(f,dl):normalize(id+' '+name+' '+mode).includes(s)));}
if(typeof module!=='undefined')module.exports={lookup,frequency,parseMeasurement,fits};
if(typeof document!=='undefined'){
const by=id=>document.getElementById(id), search=by('search'); let filter='all';
const fmt=new Intl.NumberFormat('fr-CA',{maximumFractionDigits:3,useGrouping:false});
const range=r=>fmt.format(r[0])+' à '+fmt.format(r[1])+' MHz';
const tx='TX (DL)', rx='RX (UL)';
const duplex={
  FDD:'La tour émet et reçoit sur deux plages de fréquences distinctes.',
  TDD:'La tour alterne TX et RX sur la même plage de fréquences.',
  SDL:'Cette bande sert uniquement à l’émission de la tour vers le mobile.'
};
function render(){
 const q=search.value,f=frequency(q),arr=lookup(q,filter,bandRows);
 const status=by('count');
 status.classList.toggle('visually-hidden', arr.length > 0);
 status.textContent=arr.length ? arr.length+' '+(arr.length===1?'bande':'bandes') :
   'Aucune bande de cette sélection ne correspond. Essaie n78, B66 ou 3550 MHz.';
 const frag=document.createDocumentFragment();
 for(const [id,name,mode,ul,dl,note] of arr){
   const row=el('details'),sum=el('summary'),body=el('div',undefined,'body'),grid=el('div',undefined,'grid');
   sum.append(el('strong',id,'band'),el('small',name),el('span',mode,'badge'));
   if (f !== null) {
     const directions = [];
     if (fits(f, dl)) directions.push(tx);
     if (fits(f, ul)) directions.push(rx);
     sum.append(el('span', directions.join(' + '), 'badge'));
   }
   for (const [label, value] of [[tx, range(dl)], [rx, ul ? range(ul) : 'Aucun RX tour']]) {
     const cell = el('div');
     cell.append(el('span', label), el('b', value));
     grid.append(cell);
   }
   body.append(grid,el('p',ul ? duplex[mode] : duplex.SDL));
   if(note) body.append(el('p',note));
   const reference = bandReferences[id];
   if (reference) {
     const paragraph = el('p', reference.note + ' ');
     const link = el('a', reference.label);
     link.href = reference.url;
     paragraph.append(link);
     body.append(paragraph);
   }
   row.append(sum,body);frag.append(row);
 }
 by('results').replaceChildren(frag);
}
for(const btn of document.querySelectorAll('[data-filter]'))btn.addEventListener('click',()=>{filter=btn.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));render()});
const menu = by('nav-items'), back = by('nav-back'), forward = by('nav-forward');
const menuButtons = menu.querySelectorAll('button');
for (const tab of menu.querySelectorAll('[data-tab]')) {
  tab.addEventListener('click', () => {
    for (const item of menu.querySelectorAll('[data-tab]')) {
      item.setAttribute('aria-pressed', String(item === tab));
      by(item.dataset.tab).hidden = item !== tab;
    }
    revealMenuItem(tab);
  });
}
function showMenuEdges() {
  const focused = document.activeElement;
  back.hidden = menu.scrollLeft <= 1;
  forward.hidden = menu.scrollWidth - menu.clientWidth - menu.scrollLeft <= 1;
  if (focused === back && back.hidden) menuButtons[0].focus({preventScroll: true});
  if (focused === forward && forward.hidden) menuButtons[menuButtons.length - 1].focus({preventScroll: true});
}
function scrollMenu(direction) {
  const distance = menu.clientWidth - back.offsetWidth - forward.offsetWidth;
  menu.scrollBy({left: direction * distance, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  showMenuEdges();
}
function revealMenuItem(item) {
  item.scrollIntoView({block: 'nearest', inline: 'nearest'});
  showMenuEdges();
}
back.addEventListener('click', () => scrollMenu(-1));
forward.addEventListener('click', () => scrollMenu(1));
menu.addEventListener('scroll', showMenuEdges, {passive: true});
menu.addEventListener('focusin', event => revealMenuItem(event.target));
window.addEventListener('resize', showMenuEdges);
showMenuEdges();
const bandInfo = by('band-info');
const bandInfoButton = by('band-info-open');
bandInfoButton.addEventListener('click', () => bandInfo.showModal());
bandInfo.addEventListener('close', () => bandInfoButton.focus());
search.addEventListener('input',render);render();
const update=()=>{const a=parseMeasurement(by('first').value),b=parseMeasurement(by('second').value);const d=b-a;by('delta').textContent=Number.isFinite(d)?(d>0?'+':'')+fmt.format(d)+' dB : '+(d===0?'même niveau':d>0?'niveau en hausse':'niveau en baisse')+'.':'Entre deux lectures en dBm.';};
for(const id of ['first','second'])by(id).addEventListener('input',update);
}
