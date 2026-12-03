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
const range=r=>r?fmt.format(r[0])+' à '+fmt.format(r[1])+' MHz':'Aucune';
const duplex={FDD:'Montant et descendant sur des fréquences séparées.',TDD:'Même plage pour le montant et le descendant, alternés dans le temps.',SDL:'Descendant supplémentaire : pas de liaison montante dans cette bande.'};
function render(){
 const q=search.value,f=frequency(q),arr=lookup(q,filter,bandRows);
 by('count').textContent=arr.length+' '+(arr.length===1?'bande':'bandes');
 const frag=document.createDocumentFragment();
 for(const [id,name,mode,ul,dl,note] of arr){
   const row=el('details'),sum=el('summary'),body=el('div',undefined,'body'),grid=el('div',undefined,'grid');
   sum.append(el('strong',id,'band'),el('small',name),el('span',mode,'badge'));
   if(f!==null){const u=fits(f,ul),d=fits(f,dl);sum.append(el('span',u&&d?'UL + DL':u?'UL':'DL','badge'));}
   for(const [label,r] of [['Montant · UL',ul],['Descendant · DL',dl]]){const cell=el('div');cell.append(el('span',label),el('b',range(r)));grid.append(cell);}
   body.append(grid,el('p',ul ? duplex[mode] : duplex.SDL));
   if(note) body.append(el('p',note));
   row.append(sum,body);frag.append(row);
 }
 if(!arr.length)frag.append(el('p','Aucune bande de cette sélection ne correspond. Essaie n78, B66 ou 3550 MHz.'));
 by('results').replaceChildren(frag);
}
for(const btn of document.querySelectorAll('[data-filter]'))btn.addEventListener('click',()=>{filter=btn.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));render()});
for(const btn of document.querySelectorAll('[data-tab]'))btn.addEventListener('click',()=>{document.querySelectorAll('[data-tab]').forEach(b=>{b.setAttribute('aria-pressed',String(btn===b));by(b.dataset.tab).hidden=b!==btn})});
for(const [title,content] of fieldRows){const d=el('details'),body=el('div',undefined,'body');body.append(el('p',content));d.append(el('summary',title),body);by('notes').append(d);}
search.addEventListener('input',render);render();
const update=()=>{const a=parseMeasurement(by('first').value),b=parseMeasurement(by('second').value);const d=b-a;by('delta').textContent=Number.isFinite(d)?(d>0?'+':'')+fmt.format(d)+' dB : '+(d===0?'même niveau':d>0?'niveau en hausse':'niveau en baisse')+'.':'Entre deux lectures en dBm.';};
for(const id of ['first','second'])by(id).addEventListener('input',update);
if ('serviceWorker' in navigator) {
  let checking = false;
  let retryRequested = false;
  function waitForInstall(worker) {
    return new Promise(resolve => {
      function settled() {
        if (worker.state === 'installing') return;
        worker.removeEventListener('statechange', settled);
        resolve();
      }
      worker.addEventListener('statechange', settled);
      settled();
    });
  }
  async function checkForUpdates() {
    if (checking) {
      retryRequested = true;
      return;
    }
    checking = true;
    do {
      retryRequested = false;
      try {
        const registration = await navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'});
        if (registration.active) {
          // Une reconnexion peut arriver avant que le téléchargement interrompu ait échoué.
          if (registration.installing) await waitForInstall(registration.installing);
          await registration.update();
        }
      } catch {
        // Une prochaine ouverture, reprise ou reconnexion relancera le contrôle.
      }
    } while (retryRequested);
    checking = false;
  }
  const workerURL = new URL('./sw.js', document.baseURI).href;
  function markOfflineReady() {
    if (navigator.serviceWorker.controller?.scriptURL === workerURL) by('offline').textContent = 'Prêt hors ligne';
  }
  navigator.serviceWorker.addEventListener('controllerchange', markOfflineReady);
  markOfflineReady();
  checkForUpdates();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdates();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) checkForUpdates(); });
  window.addEventListener('online', checkForUpdates);
}
}
