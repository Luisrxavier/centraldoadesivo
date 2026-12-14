const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const R=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const STATUS=['Aguardando pagamento','Pagamento aprovado','Aguardando conferência da arte','Arte em análise','Aguardando aprovação do cliente','Aprovado para produção','Em produção','Em acabamento','Pronto para retirada','Enviado','Concluído','Cancelado'];
const calcular=(p,acr,l,a,q)=>Math.max(Math.round(l*a/10000*q*(p.preco+acr)),p.minimo);
const ACAB={meio_corte:'Meio corte (corte de contorno)',laminacao:'Laminação',verniz:'Verniz'};
const acrescimo=(p,ac,i)=>/adesivo/i.test(p.categoria)?Object.keys(ACAB).reduce((s,k)=>s+(i[k]?ac[k]:0),0):0;
const acabDemo=d=>({meio_corte:1500,laminacao:d.lam??1200,verniz:1000,...d.acab});
const DEMO=!CONFIG.url||!CONFIG.chave;
const sb=DEMO?null:supabase.createClient(CONFIG.url,CONFIG.chave);
if(DEMO)document.body.insertAdjacentHTML('afterbegin','<div class="aviso">Modo demonstração: os dados ficam só neste navegador.</div>');
const ok=({data,error})=>{if(error)throw error;return data};
const inicial=()=>({lam:1200,pedidos:[],produtos:[['Adesivo em vinil brilho','Adesivos',6000],['Adesivo transparente','Adesivos',7500],['Lona com ilhós','Lonas',4500],['Banner com bastão','Banners',5500]].map((p,i)=>({id:i+1,nome:p[0],categoria:p[1],preco:p[2],minimo:2000,ativo:true}))});
const ler=()=>JSON.parse(localStorage.getItem('cda')||'null')||inicial();
const gravar=d=>localStorage.setItem('cda',JSON.stringify(d));
const API={
 async loja(){if(DEMO){const d=ler();return{produtos:d.produtos,acab:acabDemo(d)}}
  return{produtos:ok(await sb.from('produtos').select('*').order('id')),acab:ok(await sb.from('ajustes').select('meio_corte,laminacao,verniz').single())}},
 async criar(c,itens){if(DEMO){const d=ler();const it=itens.map(i=>{const p=d.produtos.find(p=>p.id==i.produto);return{...i,nome:p.nome,total:calcular(p,acrescimo(p,acabDemo(d),i),i.largura,i.altura,i.qtd)}});
   const o={id:1001+d.pedidos.length,...c,itens:it,total:it.reduce((s,i)=>s+i.total,0),status:STATUS[0]};d.pedidos.push(o);gravar(d);return o}
  return ok(await sb.rpc('criar_pedido',{p_nome:c.nome,p_whatsapp:c.whatsapp,p_recebimento:c.recebimento,p_forma:c.forma,p_itens:itens}))},
 async pedidos(){return DEMO?ler().pedidos.reverse():ok(await sb.from('pedidos').select('*').order('id',{ascending:false}))},
 async status(id,status){if(DEMO){const d=ler();d.pedidos.find(o=>o.id==id).status=status;return gravar(d)}
  if(!ok(await sb.from('pedidos').update({status}).eq('id',id).select()).length)throw new Error('Sem permissão')},
 async produto(p){if(DEMO){const d=ler(),i=d.produtos.findIndex(x=>x.id==p.id);if(i<0)d.produtos.push({...p,id:Date.now()});else d.produtos[i]=p;return gravar(d)}
  const {id,...dados}=p,t=sb.from('produtos');if(!ok(await(id?t.update(dados).eq('id',id):t.insert(dados)).select()).length)throw new Error('Sem permissão')},
 async acab(k,v){if(DEMO){const d=ler();d.acab={...acabDemo(d),[k]:v};return gravar(d)}
  if(!ok(await sb.from('ajustes').update({[k]:v}).eq('id',1).select()).length)throw new Error('Sem permissão')}
};
addEventListener('unhandledrejection',e=>{const r=e.reason||{};if(/metamask|extension:\/\//i.test(r.message+' '+r.stack))return;alert('Não foi possível concluir: '+(r.message||r))});
