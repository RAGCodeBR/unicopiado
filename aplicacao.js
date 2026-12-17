import {agents} from './dados.js'
import {data,save,storageKey,ticketFor} from './modelo.js'
import {$,root,dialog,form,bar,heading,button,go,empty,esc,initials,download} from './ui.js'
import {group,conversation,editStatus,newTicket,manageTicket} from './equipe.js'
import {reports,reportPage,showSamples} from './relatorios.js'
import {config,registrations,recordPage,editRecord,deleteRecord,fileDownload,simulateCampaign} from './cadastros.js'

const indicators={inicio:'Atendimentos',equipe:'Produtividade - Equipe',agente:'Produtividade - Agente'}
const titles={...indicators,...reports,...config,agentes:'Agentes',atendimentos:'Atendimentos',chat:'Chat Interno',ticket:'Atendimento',contatos:'Contatos',notificacoes:'Notificações',ajuda:'Ajuda',armazenamento:'Armazenamento',perfil:'Meu perfil',sair:'Sair'}
const direct=['inicio','agentes','chat','contatos','historico','notificacoes','ajuda','filas','sair']
const reportMenu={...reports}
delete reportMenu.capturas
delete reportMenu.timelapses
reportMenu.prod='Produtividade   ›'

export function mount({openPopup,closePopup,notice,syncDashboard,resetView}){
  let route,filters={}
  const navButtons=[...document.querySelectorAll('nav button')]
  function goTo(id,options={}){
    closePopup()
    if(dialog.open)dialog.close()
    const params=new URLSearchParams(options).toString()
    const hash='#'+id+(params?'?'+params:'')
    if(location.hash===hash) loadRoute()
    else location.hash=hash
  }
  function loadRoute(){
    closePopup()
    if(dialog.open)dialog.close()
    const [key,query]=location.hash.slice(1).split('?')
    route=Object.hasOwn(titles,key)?key:'inicio'
    filters={}
    const params=new URLSearchParams(query)
    if(/^\d+$/.test(params.get('id')))filters.id=Number(params.get('id'))
    if(agents.includes(params.get('person')))filters.person=params.get('person')
    if(data.filas.some(f=>f.name===params.get('queue')))filters.queue=params.get('queue')
    window.scrollTo(0,0)
    render()
  }
  function menu(anchor,items){
    openPopup(anchor,Object.values(items),null,index=>{
      const id=Object.keys(items)[index]
      if(id==='prod')return menu(anchor,{capturas:'Capturas',timelapses:'Timelapses'})
      if(id==='cadastros')return menu(anchor,registrations)
      if(id==='inicio')resetView()
      goTo(id)
    })
  }
  function bindHeader(){
    navButtons.forEach((b,i)=>{
      b.onclick=()=>{
        if(i===0)return menu(b,indicators)
        if(i===4)return menu(b,reportMenu)
        if(i===7)return menu(b,{filas:'Filas',campanhas:'Campanhas',cadastros:'Cadastros   ›'})
        if(i===8)return confirmExit()
        goTo(direct[i])
      }
    })
    $('.profile').onclick=()=>menu($('.profile'),{perfil:'Meu perfil',armazenamento:'Armazenamento',sair:'Sair'})
    $('.storage').onclick=()=>goTo('armazenamento')
    $('.brand').onclick=e=>{e.preventDefault();resetView();goTo('inicio')}
    $('#inicio tbody').addEventListener('click',e=>{
      const name=e.target.closest('tr')?.cells[0].textContent
      if(agents.includes(name))goTo('agente',{person:name})
      else if(name)goTo('campanhas')
    })
  }
  function renderHeader(){
    let active=direct.indexOf(route)
    if(Object.hasOwn(indicators,route))active=0
    if(['ticket','atendimentos'].includes(route))active=1
    if(Object.hasOwn(reports,route))active=4
    if(Object.hasOwn(config,route))active=7
    navButtons.forEach((b,i)=>{
      const label=b.querySelector('span')
      if(active===i)b.setAttribute('aria-current','page')
      else b.removeAttribute('aria-current')
      label.hidden=active!==i
      label.textContent=titles[route]
    })
    const unread=data.alerts.filter(a=>!a.read).length
    navButtons[5].classList.toggle('unread',unread>0)
    $('.avatar').textContent=initials(data.profile)
    $('.name').innerHTML='<b>'+esc(data.profile)+'</b>'+esc(data.role)
    $('.profile').setAttribute('aria-label',data.profile)
    document.title='UNICOPIADO • '+titles[route]
  }

  function confirmExit(){
    form('Sair da demonstração',{}, {},()=>{
      sessionStorage.setItem('unicopiado.saiu','1')
      render()
    },'Sair','<p>Seus registros permanecerão neste navegador.</p>')
  }
  function render(){
    if(route==='sair'&&!sessionStorage.getItem('unicopiado.saiu')){
      history.replaceState(null,'','#inicio')
      route='inicio'
      confirmExit()
    }
    const signedOut=!!sessionStorage.getItem('unicopiado.saiu')
    $('header').hidden=signedOut
    $('#inicio').hidden=signedOut||route!=='inicio'
    root.hidden=!signedOut&&route==='inicio'
    root.innerHTML=''
    $('.tip').hidden=true
    root.onchange=null
    if(signedOut){
      document.title='UNICOPIADO • Acesso local'
      root.innerHTML=`<div class="welcome"><img src="assets/marca.svg" width="58" alt=""><h1>UNICOPIADO</h1><p>Demonstração local</p>${button('Entrar novamente','enter','','primary')}</div>`
      return
    }
    renderHeader()
    if(route==='inicio')return syncDashboard()
    const ctx={route,filters,goTo,notify:notice}
    root.onchange=e=>{
      if(!e.target.dataset.filter)return
      filters[e.target.dataset.filter]=e.target.value
      render()
    }
    if(['agentes','equipe','agente','atendimentos'].includes(route))return group(ctx)
    if(['chat','ticket'].includes(route))return conversation(ctx)
    if(['contatos','oportunidades'].includes(route)||Object.hasOwn(config,route))return recordPage(ctx)
    if(Object.hasOwn(reports,route))return reportPage(ctx)
    if(route==='perfil') {
      root.innerHTML=bar('Meu perfil')+`<div class="box surface compact"><div class="person"><span class="initial">${initials(data.profile)}</span><div><h2>${esc(data.profile)}</h2><small>${esc(data.role)}</small></div>${button('Editar perfil','profile','','primary')}</div></div>`
    }
    if(route==='armazenamento'){
      const size=new Blob([JSON.stringify(data)]).size
      root.innerHTML=bar('Armazenamento')+`<div class="surface box compact">${heading('Dados neste navegador',(size/1024).toFixed(1)+' KB')}
      <p>${data.contacts.length} contatos · ${data.tickets.length} atendimentos · ${data.arquivos.length} arquivos</p>
      <div class="actions">${go('Galeria de arquivos','arquivos')}${button('Baixar cópia dos dados','backup','','primary')}</div></div>`
    }
    if(route==='notificacoes'){
      root.innerHTML=bar('Notificações',button('Marcar todas como lidas','read-all','','primary'))+
      `<div class="surface box">${data.alerts.map((a,i)=>`<div class="alert ${a.read?'':'fresh'}"><b>${esc(a.text)}</b>${button(a.read?'Marcar como não lida':'Marcar como lida','read',i)}${button('Abrir','alert',i,'primary')}</div>`).join('')||empty('Nenhuma notificação')}</div>`
    }
    if(route==='ajuda'){
      const help=[
        ['Como acompanhar a equipe?','Veja os indicadores por agente, altere o estado e acompanhe a distribuição das filas.','agentes'],
        ['Como abrir um atendimento?','Escolha um contato e clique em Atender. Em Gerenciar você pode transferir, agendar ou encerrar.','contatos'],
        ['Como testar uma mensagem?','Selecione uma conversa e escreva ou escolha uma resposta rápida. As mensagens ficam neste navegador.','chat'],
        ['Como baixar os dados?','Abra um relatório, filtre as linhas e selecione Exportar CSV.','relagentes'],
        ['Como configurar a demonstração?','Edite as filas, crie campanhas simuladas e organize os cadastros no menu de configurações.','filas'],
        ...data.base.map(r=>[r.name,r.body,'base'])
      ]
      root.innerHTML=bar('Ajuda',go('Base de conhecimento','base'))+'<div class="surface box compact">'+help.map(([title,text,id])=>`<details><summary>${esc(title)}</summary><p>${esc(text)}</p>${go(titles[id],id)}</details>`).join('')+'</div>'
    }
  }

  function done(){
    render()
    notice('Alterações salvas neste navegador')
  }
  function handle(event){
    const target=event.target.closest('[data-action]')
    if(!target)return
    const {action,id}=target.dataset
    const n=Number(id)
    switch(action){
      case 'close':dialog.close();break
      case 'go':goTo(id);break
      case 'enter':sessionStorage.removeItem('unicopiado.saiu');goTo('inicio');break
      case 'select-queue':filters.queue=id;render();break
      case 'queue-team':goTo('agentes',{queue:id});break
      case 'talk':goTo('chat',{id});break
      case 'agent':goTo('agente',{person:id});break
      case 'ticket':goTo('ticket',{id});break
      case 'manage':manageTicket(n,done);break
      case 'reopen':{
        const ticket=data.tickets.find(t=>t.id===n)
        ticket.status='Em atendimento'
        ticket.scheduled=''
        save('Atendimento #'+id+' reaberto','atendimentos')
        goTo('ticket',{id})
        break
      }
      case 'attend':goTo('ticket',{id:ticketFor(data.contacts.find(c=>c.id===n)).id});break
      case 'new-ticket':newTicket(id=>goTo('ticket',{id}));break
      case 'status':editStatus(id,done);break
      case 'add':editRecord(route,-1,done);break
      case 'edit':editRecord(route,n,done);break
      case 'delete':deleteRecord(route,n,done);break
      case 'simulate':simulateCampaign(n,done);break
      case 'download':fileDownload(n);break
      case 'frame':showSamples(n,route==='timelapses');break
      case 'profile':form('Meu perfil',{profile:['Nome'],role:['Função']},data,r=>{Object.assign(data,r);save();done()});break
      case 'backup':download('unicopiado.json',new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));break
      case 'read-all':data.alerts.forEach(a=>a.read=true);save();render();break
      case 'read':data.alerts[n].read=!data.alerts[n].read;save();render();break
      case 'alert':data.alerts[n].read=true;save();goTo(data.alerts[n].link);break
    }
  }
  root.addEventListener('click',handle)
  dialog.addEventListener('click',handle)
  window.addEventListener('hashchange',loadRoute)
  window.addEventListener('storage',e=>{
    if(e.key===storageKey&&e.newValue){
      Object.assign(data,JSON.parse(e.newValue))
      if(!dialog.open)render()
    }
  })
  bindHeader()
  loadRoute()
}
