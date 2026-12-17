import {periods} from './dados.js'
import {data,agentRows,queueOptions,dashboardData} from './modelo.js'
import {root,dialog,esc,button,go,bar,search,select,grid,openDialog,chip} from './ui.js'
import {contactName} from './equipe.js'

export const reports={
  historico:'Histórico de Chats',agendados:'Reaberturas agendadas',oportunidades:'Histórico de Oportunidades',
  relagentes:'Agentes',relfilas:'Filas',pausas:'Relatório de Pausas',monitoramento:'Monitoramento',
  inativos:'Usuários Inativos',capturas:'Capturas',timelapses:'Timelapses'
}
export function reportPage({route,filters}) {
  const period=periods.indexOf(filters.period||'Hoje')
  const queues=queueOptions()
  const queue=queues.indexOf(filters.queue||'Todas')
  const team=agentRows(period,Math.max(0,queue))
  const tickets=data.tickets.filter(t=>route!=='agendados'||t.status==='Agendado')
  const inactive=team.filter(a=>a.status==='Offline')
  const volume=dashboardData({period,queue:0}).queues[1]
  const frames=route==='capturas'||route==='timelapses'
  const sources={
    historico:[['Protocolo','Data','Contato','Fila','Agente','Estado'],tickets.map(t=>['#'+t.id,t.date.split('-').reverse().join('/'),contactName(t),t.queue,t.owner,t.status]),i=>button('Ver conversa','ticket',tickets[i].id),5],
    agendados:[['Reabrir em','Contato','Agente','Fila'],tickets.map(t=>[new Date(t.scheduled).toLocaleString('pt-BR'),contactName(t),t.owner,t.queue]),i=>button('Alterar','manage',tickets[i].id)+button('Reabrir','reopen',tickets[i].id)],
    relagentes:[['Agente','Atendimentos','Enviadas','Recebidas','TMA'],team.map(a=>[a.name,a.count,a.sent,a.received,a.tma]),i=>button('Detalhar','agent',team[i].name)],
    relfilas:[['Fila','Canal','Agentes','Atendimentos','Estado'],data.filas.map((f,i)=>[f.name,f.channel,team.filter(a=>a.queue===f.name).length,volume[i]||0,f.active]),i=>button('Ver agentes','queue-team',data.filas[i].name),4],
    pausas:[['Agente','Motivo','Início','Fim'],data.pauses.map(p=>[p.name,p.reason,p.start,p.end||'Em andamento']),i=>button('Estado','status',data.pauses[i].name)],
    monitoramento:[['Agente','Fila','Abertos','Atendimentos de hoje','Estado'],team.map(a=>[a.name,a.queue,data.tickets.filter(t=>t.owner===a.name&&t.status!=='Encerrado').length,a.count,a.status]),i=>button('Alterar estado','status',team[i].name),4],
    inativos:[['Agente','Fila','Estado'],inactive.map(a=>[a.name,a.queue,a.status]),i=>button('Mudar estado','status',inactive[i].name),2]
  }
  const [columns,rows,actions,badge]=frames?
    [['Agente','Fila','Período','Amostras simuladas'],team.map(a=>[a.name,a.queue,'08h – 12h',5]),i=>button(route==='capturas'?'Visualizar':'Reproduzir','frame',i)]:sources[route]
  const periodControl=['relagentes','relfilas'].includes(route)?select('Período','period',periods.slice(0,-1),filters.period):''
  const queueControl=route==='relagentes'?select('Fila','queue',queues,filters.queue):''
  root.innerHTML=bar(reports[route],periodControl+queueControl+search()+'<button class="primary" id="exportar">Exportar CSV</button>')+
    (frames?'<p class="description">Prévia com indicadores fictícios. Nenhuma tela de usuário foi gravada.</p>':'')+
    '<div id="grade" class="surface"></div>'
  grid(columns,rows,actions,{badge,file:route})
}

export function showSamples(index,auto){
  const person=agentRows()[index]
  let frame=0
  let timer
  openDialog('Produtividade • '+person.name,`<div id="sample"></div><div class="actions"><button id="prev" class="soft">Anterior</button><button id="play" class="primary">Reproduzir</button><button id="next" class="soft">Próxima</button></div>`)
  const play=dialog.querySelector('#play')
  function draw(){
    const value=[.12,.3,.57,.82,1][frame]
    dialog.querySelector('#sample').innerHTML=`<div class="snapshot"><div class="sectiontitle"><h2>${frame+8}h00</h2>${chip('Simulação')}</div>
      ${[['Atendimentos',person.count],['Enviadas',person.sent],['Recebidas',person.received]].map(([label,n])=>`<div class="rank"><span>${label}</span><div><i style="width:${value*100}%"></i></div><b>${Math.round(n*value)}</b></div>`).join('')}</div>`
  }
  function stop(){clearInterval(timer);timer=null;play.textContent='Reproduzir'}
  play.onclick=()=>{
    if(timer)return stop()
    if(frame===4){frame=0;draw()}
    play.textContent='Pausar'
    timer=setInterval(()=>{frame++;draw();if(frame===4)stop()},950)
  }
  dialog.querySelector('#next').onclick=()=>{stop();frame=(frame+1)%5;draw()}
  dialog.querySelector('#prev').onclick=()=>{stop();frame=(frame+4)%5;draw()}
  dialog.addEventListener('close',stop,{once:true})
  draw()
  if(auto)play.click()
}
