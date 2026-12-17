import {agents,periods} from './dados.js'
import {data,statuses,queueOptions,agentRows,changeStatus,save,today,currentTime} from './modelo.js'
import {$,root,esc,initials,button,go,bar,tabs,search,select,empty,chip,choices,heading,grid,form,norm} from './ui.js'

const panels={agentes:'Agentes',equipe:'Produtividade',atendimentos:'Atendimentos'}
const queueList=()=>data.filas.map(f=>f.name)
export function group({route,filters,goTo,notify}){
  const productivity=['equipe','agente'].includes(route)
  const user=filters.person||agents[0]
  const chosen=filters.queue||'Todas'
  const team=agentRows(periods.indexOf(filters.period||'Hoje'),Math.max(0,queueOptions().indexOf(chosen)))
  const toolbar=productivity?tabs({equipe:'Equipe',agente:'Agente'},route)+
    (route==='agente'?select('Agente','person',agents,user):'')+select('Período','period',periods.slice(0,-1),filters.period):
    search('Buscar...')+select('Estado','status',['Todos',...(route==='agentes'?statuses:['Aguardando','Agendado','Em atendimento','Encerrado'])],filters.status)
  root.innerHTML=bar(productivity?'Produtividade':'Painel de agentes',tabs(panels,route==='agente'?'equipe':route))+
    `<div class="surface modulebar">${select('Fila','queue',['Todas',...queueList()],chosen)}${toolbar}${route==='atendimentos'?button('Novo atendimento','new-ticket','','primary'):''}</div>`+
    '<div id="resultado"></div>'
  const area=$('#resultado')
  const inQueue=item=>chosen==='Todas'||item.queue===chosen
  const inState=item=>!filters.status||filters.status==='Todos'||item.status===filters.status
  if(route==='atendimentos'){
    const tickets=data.tickets.filter(t=>inQueue(t)&&inState(t))
    area.innerHTML='<div class="surface" id="grade"></div>'
    grid(['Protocolo','Contato','Assunto','Fila','Agente','Estado'],tickets.map(t=>['#'+t.id,contactName(t),t.topic,t.queue,t.owner,t.status]),i=>button('Abrir','ticket',tickets[i].id),{badge:5})
    return
  }
  if(productivity){
    const list=route==='agente'?team.filter(a=>a.name===user):team
    const sum=key=>list.reduce((n,a)=>n+a[key],0)
    const peak=Math.max(...list.map(a=>a.count),1)
    const values=route==='agente'?[['Atendimentos','count'],['Enviadas','sent'],['Recebidas','received']].map(([name,key])=>[name,sum(key),Math.max(sum('sent'),sum('received'),1)]):list.map(a=>[a.name,a.count,peak])
    area.innerHTML=`<div class="surface summaries">${[['Atendimentos',sum('count')],['Mensagens enviadas',sum('sent')],['Mensagens recebidas',sum('received')],[route==='agente'?'TMA':'Agentes',route==='agente'?list[0].tma:list.length]].map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')}</div>
    <div class="surface box">${heading(route==='agente'?user:'Atendimentos por agente',filters.period||'Hoje')}
    ${values.map(([label,n,max])=>`<div class="rank"><span>${label}</span><div><i style="width:${n*100/max}%"></i></div><b>${n}</b></div>`).join('')}</div>
    <div id="grade" class="surface"></div>`
    grid(['Agente','Atendimentos','Enviadas','Recebidas','TMA','Estado'],list.map(a=>[a.name,a.count,a.sent,a.received,a.tma,a.status]),i=>route==='agente'?button('Conversar','talk',agents.indexOf(user)+1):button('Detalhar','agent',list[i].name),{badge:5})
    return
  }
  function draw(){
    const query=norm($('#busca').value)
    const list=team.filter(a=>inQueue(a)&&inState(a)&&norm(a.name+' '+a.queue).includes(query))
    area.innerHTML=`<div class="agent-layout"><aside class="box surface">${heading('Filas','Hoje')}
    ${['Todas',...queueList()].map(name=>`<button class="line ${chosen===name?'picked':''}" data-action="select-queue" data-id="${esc(name)}">${esc(name)}<b>${data.team.filter(a=>name==='Todas'||a.queue===name).length}</b></button>`).join('')}</aside>
    <div class="agents">${list.map(a=>`<article class="surface agent"><div class="person"><span class="initial">${initials(a.name)}</span><div><h2>${a.name}</h2><small>${esc(a.queue)}</small></div>${chip(a.status)}</div>
      <div class="pair"><div>Atendimentos<strong>${a.count}</strong></div><div>TMA<strong>${a.tma}</strong></div></div>
      <div class="actions">${button('Produtividade','agent',a.name)}${button('Chat','talk',agents.indexOf(a.name)+1)}${button('Alterar estado','status',a.name,'primary')}</div></article>`).join('')||empty('Nenhum agente encontrado')}</div></div>`
  }
  $('#busca').oninput=draw
  draw()
}

export const contactName=t=>data.contacts.find(c=>c.id===t.contact)?.name||'Contato arquivado'

export function editStatus(name,done){
  const person=data.team.find(a=>a.name===name)
  form('Estado de '+name,{status:['Estado',statuses],queue:['Fila',queueList()],reason:['Motivo da pausa','text',false]},person,record=>{
    person.queue=record.queue
    changeStatus(person,record.status,record.reason||'Intervalo')
    save()
    done()
  })
}

export function newTicket(done){
  const contacts=data.contacts.map(c=>c.name)
  form('Novo atendimento',{name:['Contato',contacts],topic:['Assunto'],owner:['Agente',agents],queue:['Fila',queueList()]},{},r=>{
    const c=data.contacts.find(c=>c.name===r.name)
    const id=Math.max(...data.tickets.map(t=>t.id),0)+1
    data.tickets.unshift({id,contact:c.id,owner:r.owner,topic:r.topic,queue:r.queue,created:true,hour:new Date().getHours(),status:'Em atendimento',date:today(),scheduled:'',messages:[]})
    save('Atendimento #'+id+' aberto por '+r.owner,'atendimentos')
    done(id)
  },'Abrir atendimento')
}

export function conversation({route,filters,goTo,notify}){
  const internal=route==='chat'
  const list=internal?data.contacts:data.tickets
  const current=list.find(item=>item.id===+filters.id)||list[0]
  if(!current){root.innerHTML=bar('Chat Interno',go('Adicionar contato','contatos'))+empty('Nenhuma conversa disponível');return}
  const label=item=>internal?item.name:contactName(item)
  const messages=item=>internal?(data.chats[item.id]||=[]):item.messages
  const thread=messages(current)
  const disabled=!internal&&current.status==='Encerrado'
  const headline=internal?'Chat Interno':'Atendimento #'+current.id
  root.innerHTML=bar(headline,internal?go('Contatos','contatos'):go('Ver atendimentos','atendimentos'))+
    `<div class="surface messenger"><aside>${search('Buscar conversa')}<div id="threads"></div></aside>
    <section class="dialogue">
      <div class="person"><span class="initial">${initials(label(current))}</span><div><h2>${esc(label(current))}</h2><small>${internal?'Conversa local':esc(current.topic)+' · '+esc(current.owner)}</small></div>
      ${internal?chip(data.team.find(a=>a.name===current.name)?.status||'Contato'):button('Gerenciar','manage',current.id)}</div>
      <div class="history">${thread.map(m=>`<div class="bubble ${m.mine?'mine':''}">${esc(m.text)}<time>${esc(m.time)}</time></div>`).join('')||empty('Escreva a primeira mensagem')}</div>
      ${disabled?`<div class="composer">${button('Reabrir atendimento','reopen',current.id,'primary')}</div>`:`<form class="composer"><select aria-label="Mensagens predefinidas" id="quick"><option value="">Respostas rápidas</option>${data.mensagens.map((m,i)=>`<option value="${i}">${esc(m.name)}</option>`).join('')}</select><input name="message" required maxlength="2000" autocomplete="off" placeholder="Digite uma mensagem..." aria-label="Mensagem"><button class="primary">Enviar</button></form>`}
    </section></div>`
  function listing(){
    const query=norm($('#busca').value)
    $('#threads').innerHTML=list.filter(t=>norm(label(t)+' '+(t.topic||'')).includes(query)).map(t=>`<button class="thread ${t===current?'picked':''}" data-id="${t.id}" data-action="${internal?'talk':'ticket'}">
      <span class="initial">${initials(label(t))}</span><span><b>${esc(label(t))}</b><small>${esc(internal?messages(t).at(-1)?.text||'Iniciar conversa':t.topic+' · '+t.status)}</small></span></button>`).join('')||empty('Nenhuma conversa')
  }
  $('#busca').oninput=listing
  listing()
  const picked=$('#threads .picked')
  if(picked)picked.scrollIntoView({block:"nearest",inline:"nearest"})
  $('.history').scrollTop=$('.history').scrollHeight
  if(disabled)return
  const compose=$('.composer'),input=compose.elements.message
  const key='rascunho.'+route+'.'+current.id
  input.value=sessionStorage.getItem(key)||''
  input.oninput=()=>sessionStorage.setItem(key,input.value)
  $('#quick').onchange=e=>{
    if(e.target.value==='')return
    input.value=data.mensagens[e.target.value].body
    input.oninput()
    input.focus()
    e.target.value=''
  }
  compose.onsubmit=e=>{
    e.preventDefault()
    if(!input.value.trim())return
    thread.push({text:input.value.trim(),mine:true,date:today(),time:currentTime()})
    save()
    sessionStorage.removeItem(key)
    conversation({route,filters,goTo,notify})
    $('.composer input').focus()
  }
}

export function manageTicket(id,done){
  const ticket=data.tickets.find(t=>t.id===+id)
  form('Atendimento #'+id,{topic:['Assunto'],owner:['Agente',agents],queue:['Fila',queueList()],status:['Estado',['Em atendimento','Agendado','Aguardando','Encerrado']],scheduled:['Data de reabertura','datetime-local',false]},ticket,record=>{
    if(record.status==='Agendado'&&!record.scheduled)throw Error('Informe a data de reabertura.')
    if(record.status!=='Agendado')record.scheduled=''
    Object.assign(ticket,record)
    save('Atendimento #'+id+' • '+ticket.status,'atendimentos')
    done()
  })
}
