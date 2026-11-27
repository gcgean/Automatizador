// Na impressão, cada proposta é medida na largura do A4 e reduzida se passar de uma folha.
// Na tela (inclusive no celular) nada é reduzido; a impressão abre sozinha só no computador.
(()=>{
 const A4=297*96/25.4,root=document.documentElement;
 const fit=()=>{
  root.classList.add('measuring');
  for(const sheet of document.querySelectorAll('.sheet')){
   sheet.style.zoom='';sheet.style.minHeight='0';
   const h=sheet.getBoundingClientRect().height;
   sheet.style.minHeight='';if(h>A4-2)sheet.style.zoom=String(Math.max(.78,(A4-6)/h));
  }
 };
 const reset=()=>{root.classList.remove('measuring');for(const sheet of document.querySelectorAll('.sheet'))sheet.style.zoom='';};
 window.addEventListener('beforeprint',fit);window.addEventListener('afterprint',reset);
 const print=()=>{fit();window.print();};
 document.getElementById('print')?.addEventListener('click',print);
 if(!matchMedia('(min-width: 821px) and (hover: hover)').matches)return;
 const images=[...document.images].map(img=>img.complete?null:new Promise(r=>{img.onload=img.onerror=r;})).filter(Boolean);
 Promise.race([Promise.all([document.fonts?.ready,...images]),new Promise(r=>setTimeout(r,4000))]).then(()=>setTimeout(print,300));
})();
