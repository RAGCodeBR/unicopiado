export const $ = s=>document.querySelector(s)
export const root=$('#modulo')
export const dialog=$('#janela')
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export const initials=name=>esc(name.trim().split(/\s+/).map(n=>n[0]).join('').slice(0,2).toUpperCase())
export const norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export const button=(label,action,id='',css='soft')=>`<button class="${css}" data-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`
export const go=(label,id,css='soft')=>button(label,'go',id,css)
export function tabs(items,selected){
  return '<div class="subtabs">'+Object.entries(items).map(([id,name])=>go(name,id,id===selected?'chosen':'')).join('')+'</div>'
}
export const choices=(list,selected)=>list.map((label,i)=>`<option ${String(label)===String(selected)?'selected':''}>${esc(label)}</option>`).join('')
export const select=(caption,key,options,selected)=>`<label class="control">${esc(caption)}<select data-filter="${key}">${choices(options,selected)}</select></label>`
export const search=(hint='Pesquisar ...')=>`<input type="search" id="busca" aria-label="Pesquisar" placeholder="${hint}" autocomplete="off">`
export const empty=msg=>`<div class="no-data">${esc(msg)}</div>`
export const chip=value=>`<span class="pill ${['Disponível','Ativa','Concluída','Ganha','Resolvido'].includes(value)?'green':['Agendado','Em pausa','Aguardando','Pausada'].includes(value)?'amber':['Offline','Encerrado','Perdida'].includes(value)?'grey':''}">${esc(value)}</span>`
export const bar=(name,actions='')=>`<div class="surface modulebar"><h1>${esc(name)}</h1>${actions}</div>`
export const heading=(title,caption='')=>`<div class="sectiontitle"><h2>${esc(title)}</h2><span>${esc(caption)}</span></div>`

export function openDialog(title,html){
  dialog.innerHTML=`<div class="modal-title"><h2>${esc(title)}</h2><button aria-label="Fechar" class="close" data-action="close">×</button></div>${html}`
  if(!dialog.open) dialog.showModal()
  dialog.querySelector('input,textarea,select')?.focus()
}
export function form(title,fields,initial,onSave,submit='Salvar',intro=''){
  const controls=Object.entries(fields).map(([key,[label,type='text',required=true]])=>{
    const value=esc(initial[key])
    const attrs=`name="${key}" ${required?'required':''}`
    const control=Array.isArray(type)?`<select ${attrs}>${choices(type,initial[key])}</select>`:
      type==='textarea'?`<textarea ${attrs} rows="4" maxlength="3000">${value}</textarea>`:
      `<input ${attrs} type="${type}" ${type==='file'?'':`value="${value}"`} maxlength="100" ${type==='number'?'min="0" step="0.01"':''}>`
    return `<label>${esc(label)}${control}</label>`
  }).join('')
  openDialog(title,`<form class="edit">${intro}${controls}<div role="alert"></div><div class="actions">${button('Cancelar','close')}<button class="primary" type="submit">${submit}</button></div></form>`)
  const edit=dialog.querySelector('form')
  edit.querySelector('[data-action=close]').type='button'
  edit.onsubmit=async e=>{
    e.preventDefault()
    const record=Object.fromEntries(new FormData(edit))
    for(const k in record) if(typeof record[k]==='string')record[k]=record[k].trim()
    try{
      for(const input of edit.elements){
        if(input.required&&!record[input.name])throw Error('Preencha os campos obrigatórios.')
      }
      await onSave(record)
      if(dialog.contains(edit))dialog.close()
    }catch(err){edit.querySelector('[role=alert]').textContent=err.message}
  }
}

export function download(name,blob){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
export function csv(name,rows){
  const field=v=>{
    const text=String(v??'')
    const prefix=/^[\s]*[=+@-]/.test(text)?"'":''
    return '"'+prefix+text.replaceAll('"','""')+'"'
  }
  download(name+'.csv',new Blob(['\uFEFF'+rows.map(r=>r.map(field).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
}

// Os índices das ações são os originais, inclusive depois de filtrar ou ordenar.
export function grid(columns,rows,actions,options={}){
  const target=$('#grade')
  const lookup=$('#busca')
  let column=-1, direction=1, filtered=[]
  function draw(){
    const q=norm(lookup?.value||'')
    filtered=rows.map((row,i)=>({row,i})).filter(({row})=>norm(row.join(' ')).includes(q))
    if(column>=0)filtered.sort((a,b)=>direction*String(a.row[column]).localeCompare(String(b.row[column]),'pt-BR',{numeric:true}))
    const labels=columns.map((col,i)=>`<th><button data-col="${i}">${esc(col)}${column===i?direction>0?' ↑':' ↓':''}</button></th>`).join('')
    const lines=filtered.map(({row,i})=>`<tr>${row.map((cell,k)=>`<td>${options.badge===k?chip(cell):esc(cell)}</td>`).join('')}${actions?`<td class="functions">${actions(i)}</td>`:''}</tr>`).join('')
    target.innerHTML=`<div class="scroll"><table><thead><tr>${labels}${actions?'<th>Funções</th>':''}</tr></thead><tbody>${lines}</tbody></table>${!lines?empty('Nenhum registro encontrado'):''}</div><div class="total">${filtered.length} de ${rows.length} registros</div>`
  }
  target.onclick=e=>{
    const k=e.target.closest('[data-col]')?.dataset.col
    if(k===undefined)return
    direction=column===+k?-direction:1
    column=+k
    draw()
  }
  if(lookup)lookup.oninput=draw
  const exportButton=$('#exportar')
  if(exportButton)exportButton.onclick=()=>csv('UNICOPIADO-'+options.file,[columns,...filtered.map(r=>r.row)])
  draw()
}
