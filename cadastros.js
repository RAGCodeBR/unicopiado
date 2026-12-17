import {agents} from './dados.js'
import {data,save} from './modelo.js'
import {root,esc,bar,button,go,tabs,search,grid,form,download,openDialog} from './ui.js'

export const registrations={mensagens:'Mensagens predefinidas',arquivos:'Galeria de arquivos',base:'Base de conhecimento',templates:'Templates WA Cloud API',modelos:'Modelos HTML'}
export const config={filas:'Filas',campanhas:'Campanhas',...registrations}

function definitions(){
  const queue=['Fila',data.filas.map(f=>f.name)], name=['Nome'], body=['Mensagem','textarea']
  return {
    contatos:{name,phone:['Telefone','tel',false],email:['E-mail','email',false],queue,note:['Observações','textarea',false]},
    filas:{name,channel:['Canal',['WhatsApp','Instagram','Facebook','Chat']],active:['Estado',['Ativa','Pausada']]},
    campanhas:{name,type:['Tipo',['WhatsApp','E-mail','Chat']],queue,body,status:['Estado',['Rascunho','Em teste','Pausada','Concluída']]},
    oportunidades:{name:['Contato'],owner:['Agente',agents],value:['Valor (R$)','number'],stage:['Etapa',['Nova','Em negociação','Ganha','Perdida']]},
    mensagens:{name,body},arquivos:{name,file:['Arquivo','file']},base:{name:['Título'],body:['Conteúdo','textarea']},
    templates:{name,category:['Categoria',['Utilidade','Marketing','Autenticação']],body},
    modelos:{name,body:['Código HTML','textarea']}
  }
}
export function recordPage({route}){
  const isConfig=Object.hasOwn(config,route)
  const title=route==='contatos'?'Contatos':route==='oportunidades'?'Histórico de Oportunidades':config[route]
  const fields=definitions()[route]
  const keys=Object.keys(fields)
  const dataRows=data[route==='contatos'?'contacts':route]
  const content=dataRows.map(r=>keys.map(k=>k==='file'?r.filename:k==='value'?Number(r.value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):r[k]))
  const columns=Object.values(fields).map(x=>x[0])
  root.innerHTML=(isConfig?bar('Configurações',tabs({filas:'Filas',campanhas:'Campanhas',mensagens:'Cadastros'},Object.hasOwn(registrations,route)?'mensagens':route)):'')+
    (Object.hasOwn(registrations,route)?`<div class="surface modulebar">${tabs(registrations,route)}</div>`:'')+
    bar(title,search()+'<button class="soft" id="exportar">Exportar CSV</button>'+button('Adicionar','add','','primary'))+
    '<div class="surface" id="grade"></div>'
  grid(columns,content,i=>{
    const row=dataRows[i]
    const extra=route==='contatos'?button('Conversar','talk',row.id)+button('Atender','attend',row.id):
      route==='arquivos'?button('Baixar','download',i):
      route==='campanhas'?button('Simular','simulate',i):''
    const remove=route==='filas'&&i<4?'':button('Excluir','delete',i,'danger')
    return extra+button('Editar','edit',i)+remove
  },{file:route,badge:keys.findIndex(k=>['stage','active','status'].includes(k))})
}
async function pack(file) {
  if(file.size>1024*1024)throw Error('Escolha um arquivo de até 1 MB para a galeria local.')
  const bytes=new Uint8Array(await file.arrayBuffer())
  let binary=''
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return {filename:file.name,content:btoa(binary)}
}

export function editRecord(route,index,done){
  const collection=data[route==='contatos'?'contacts':route]
  const old=collection[index]
  const fields=definitions()[route]
  if(route==='arquivos'&&old) fields.file=['Substituir arquivo','file',false]
  const title=(old?'Editar':'Adicionar')+' · '+(config[route]|| (route==='contatos'?'Contato':'Oportunidade'))
  form(title,fields,old||{},async record=>{
    if(route==='arquivos'){
      if(record.file.name) Object.assign(record,await pack(record.file))
      delete record.file
    }
    if(['filas','contatos'].includes(route)&&collection.some(r=>r!==old&&r.name.toLowerCase()===record.name.toLowerCase()))throw Error('Este nome já está cadastrado.')
    if(route==='contatos'&&!old)record.id=Date.now()
    const backup=structuredClone(collection)
    if(route==='filas'&&old&&record.name!==old.name){
      for(const key of ['team','tickets','campanhas','contacts']){
        for(const entry of data[key])if(entry.queue===old.name)entry.queue=record.name
      }
    }
    if(old) Object.assign(old,record)
    else collection.push(record)
    try{ save() }catch{
      collection.splice(0,collection.length,...backup)
      throw Error('Espaço local insuficiente. Tente um arquivo menor.')
    }
    done()
  })
}
export function deleteRecord(route,index,done){
  const item=data[route==='contatos'?'contacts':route][index]
  const inUse=route==='filas'&&[...data.team,...data.contacts,...data.tickets,...data.campanhas].some(t=>t.queue===item.name)
  if(inUse){
    openDialog('Fila em uso','<p>Transfira os agentes, contatos, atendimentos e campanhas desta fila antes de excluí-la.</p>')
    return
  }
  form('Excluir registro',{}, {},()=>{
    data[route==='contatos'?'contacts':route].splice(index,1)
    if(route==='contatos')delete data.chats[item.id]
    save()
    done()
  },'Excluir',`<p>Excluir <b>${esc(item.name)}</b>${route==='contatos'?' e sua conversa interna':''} desta demonstração?</p>`)
}

export function fileDownload(index){
  const file=data.arquivos[index]
  download(file.filename,new Blob([Uint8Array.from(atob(file.content),c=>c.charCodeAt(0))],{type:'application/octet-stream'}))
}
export function simulateCampaign(index,done){
  const campaign=data.campanhas[index]
  const count=data.contacts.filter(c=>c.queue===campaign.queue).length
  form('Simular campanha',{}, {},()=>{
    campaign.status='Concluída'
    save('Simulação de '+campaign.name+' concluída • '+count+' contatos','campanhas')
    done()
  },'Concluir simulação',`<p>${esc(campaign.body)}</p><p>${count} contatos na fila ${esc(campaign.queue)}. Nenhuma mensagem será enviada.</p>`)
}
