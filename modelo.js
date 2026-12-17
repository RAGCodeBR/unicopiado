import {agents, queues, dateString, sample, interval} from './dados.js'

export const storageKey='unicopiado.v1'
export const statuses=['Disponível','Em atendimento','Em pausa','Offline']
export const today=()=>dateString(new Date())
const hour=()=>new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})
export function initialData(){
  const welcome=[
    'A fila da Central já está atualizada.', 'Fechei os retornos da manhã.',
    'Pode me ajudar com o próximo atendimento?', 'Enviei o resumo para a equipe.',
    'Vou acompanhar as oportunidades de hoje.', 'Volto da pausa às 14h.',
    'Os clientes agendados já estão na lista.'
  ]
  const contacts=agents.map((name,i)=>({
    id:i+1, name, phone:'(00) 90000-000'+(i+1), email:name.toLowerCase()+'@example.com',
    queue:queues[[1,2,1,3,4,2,1][i]], note:'Contato de demonstração'
  }))
  const tickets=contacts.map((c,i)=>({
    id:i+1,contact:c.id,owner:agents[(i+2)%agents.length],queue:c.queue,
    topic:['Informações','Retorno','Entrega','Pedido','Orçamento','Acompanhamento','Cadastro'][i],
    status:['Em atendimento','Agendado','Em atendimento','Aguardando','Encerrado','Agendado','Encerrado'][i],
    date:today(),scheduled:[1,5].includes(i)?today()+'T'+(i===1?'14:00':'16:00'):'',
    messages:[{text:'Olá! Poderia me ajudar com '+['uma dúvida','um retorno','a entrega','meu pedido','um orçamento','o acompanhamento','meu cadastro'][i]+'?',time:'09:0'+i,mine:false}]
  }))
  return {
    profile:'Supervisor Local',role:'Demonstração',contacts,tickets,
    team:agents.map((name,i)=>({name,queue:contacts[i].queue,status:statuses[[0,1,1,3,0,2,1][i]]})),
    chats:Object.fromEntries(contacts.map((c,i)=>[c.id,[{text:welcome[i],time:'10:'+String(12+i*6),mine:false}]])),
    alerts:[{text:'Amanda atualizou a fila de retornos.',link:'agendados',read:false},
      {text:'Igor está disponível para novos atendimentos.',link:'agentes',read:false},
      {text:'Resumo diário de produtividade disponível.',link:'equipe',read:true}],
    filas:queues.slice(1).map((name,i)=>({name,channel:i===2?'Instagram':'WhatsApp',active:'Ativa'})),
    campanhas:[{name:'Boas-vindas',queue:queues[1],type:'WhatsApp',body:'Olá! Como podemos ajudar?',status:'Rascunho'}],
    mensagens:[{name:'Saudação',body:'Olá! Como posso ajudar?'},
      {name:'Encerramento',body:'Agradeço o contato. Tenha um ótimo dia!'}],
    arquivos:[],
    base:[{name:'Como transferir um atendimento',body:'Abra o atendimento e selecione o responsável na lista de agentes. Clique em Salvar.'}],
    templates:[{name:'retorno_cliente',body:'Olá, temos uma atualização sobre seu pedido.',category:'Utilidade'}],
    modelos:[{name:'Boas-vindas',body:'<p>Olá! Obrigado pelo seu contato.</p>'}],
    oportunidades:contacts.slice(0,4).map((c,i)=>({name:c.name,owner:agents[i],value:(i+1)*120,stage:['Nova','Em negociação','Ganha','Perdida'][i]})),
    pauses:[{name:'Ourciolo',start:'11:30',reason:'Intervalo',end:''},{name:'Amanda',start:'09:30',reason:'Reunião',end:'09:50'}]
  }
}

function load(){
  try { return JSON.parse(localStorage.getItem(storageKey)) || initialData() }
  catch { return initialData() }
}
export const data=load()
export const currentTime=hour
export function save(message,link){
  if(message) data.alerts.unshift({text:message,link,read:false})
  localStorage.setItem(storageKey,JSON.stringify(data))
}

export function agentRows(period=0,queue=0) {
  const report=dashboardData({period,queue})
  return data.team.map(person=>{
    const row=report.rows.find(r=>r[0]===person.name)
    return {...person, count:row?.[1]||0, sent:row?.[4]||0, received:row?.[5]||0, tma:row?.[6]||'00:00:00'}
  })
}

export function changeStatus(person,status,reason='Intervalo'){
  if(person.status===status) return
  const open=data.pauses.find(p=>p.name===person.name&&!p.end)
  if(open) open.end=hour()
  if(status==='Em pausa') data.pauses.unshift({name:person.name,start:hour(),reason,end:''})
  person.status=status
  save(person.name+' • '+status,'agentes')
}

export function ticketFor(c) {
  let ticket=data.tickets.find(t=>t.contact===c.id&&t.status!=='Encerrado')
  if(!ticket){
    ticket={id:Math.max(0,...data.tickets.map(t=>t.id))+1,contact:c.id,owner:agents[0],queue:c.queue,
      topic:'Novo atendimento',created:true,hour:new Date().getHours(),status:'Em atendimento',date:today(),scheduled:'',messages:[]}
    data.tickets.unshift(ticket)
    save('Atendimento aberto para '+c.name,'atendimentos')
  }
  return ticket
}

// Os indicadores históricos são uma amostra. Novos atendimentos e respostas
// são somados ao recorte correspondente sem alterar a base da simulação.
export const queueOptions=()=>['Todas',...data.filas.map(f=>f.name)]
export function dashboardData(filters) {
  const names=queueOptions()
  const queue=filters.queue||0
  const chosen=names[queue]
  const [start,end]=interval(filters.period,filters.from,filters.to)
  const report=sample({...filters,queue:queue>4?0:queue})
  const synthetic=queue>4
  if(synthetic){
    report.rows=[]
    report.stats.forEach(row=>row[1]=0)
    report.daily.fill(0)
    report.hourly.fill(0)
    report.queues[1].fill(0)
    report.outcomes[1].fill(0)
    report.filters[1].fill(0)
  }
  const inRange=date=>{
    const day=Date.parse(date+'T00:00:00Z')/86400000
    return day>=start&&day<=end
  }
  const volumes=data.filas.map((f,i)=>report.queues[1][i]||0)
  const clients=new Set()
  for(const ticket of data.tickets){
    if(queue && ticket.queue!==chosen)continue
    const added=ticket.created&&inRange(ticket.date)
    const replies=ticket.messages.filter(m=>m.mine&&inRange(m.date)).length
    if(!added&&!replies)continue
    let row=report.rows.find(r=>r[0]===ticket.owner)
    if(!row){
      row=[ticket.owner,0,1,'0,0',0,0,'00:00:00']
      report.rows.push(row)
    }
    row[4]+=replies
    report.stats[2][1]+=replies
    if(!added)continue
    clients.add(ticket.contact)
    row[1]++
    row[3]=(row[1]/row[2]).toFixed(1).replace('.',',')
    report.stats[0][1]++
    report.hourly[ticket.hour]++
    report.daily[Number(ticket.date.slice(-2))-1]++
    report.filters[1][2]++
    report.outcomes[1][ticket.status==='Encerrado'?0:2]++
    const k=names.indexOf(ticket.queue)-1
    if(k>=0)volumes[k]++
  }
  const total=report.stats[0][1]
  report.stats[1][1]+=clients.size
  report.stats[1][3]=Math.round(100*report.stats[1][1]/(total||1))
  report.stats[4][1]=(total/(report.rows.length||1)).toFixed(1).replace('.',',')
  if(synthetic)report.stats[5][1]='00:00:00'
  report.queues=[names.slice(1),volumes]
  const channels=[...new Set(data.filas.map(f=>f.channel.toUpperCase()))]
  report.channels=[channels,channels.map(name=>volumes.reduce((n,v,i)=>n+(data.filas[i].channel.toUpperCase()===name?v:0),0))]
  return report
}
