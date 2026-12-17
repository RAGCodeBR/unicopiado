import { mount } from './aplicacao.js'
import { dashboardData,queueOptions } from './modelo.js'
import { esc } from './ui.js'
import { periods, dateString, integration, split } from './dados.js'
import { bars, pie, palette } from './graficos.js'

const $ = selector => document.querySelector(selector)
const icon = (name, width=1) => `<svg class="icon" style="width:${width}em" aria-hidden="true"><use href="assets/icones.svg#i-${name}"/></svg>`
const nav = [
  ['Painel e Indicadores','tachometer',1.125], ['Painel de agentes','user-friends',1.25],
  ['Chat Interno','comment-alt-smile'], ['Contatos','address-book',.875],
  ['Relatórios','print'], ['Notificações','bell',.875], ['Ajuda','question',.75],
  ['Configurações','cog'], ['Sair','power-off']
]
$('nav').innerHTML = nav.map(([title,id,width],i) =>
  `<button title="${title}" aria-label="${title}" aria-expanded="false" data-info="${title}">${icon(id,width)}<span hidden></span></button>`
).join('')

const today = dateString(new Date())
$('#from').value = $('#to').value = today
const state = { view:0, time:0, byQueue:0, byOutcome:0, queue:0, period:0,
  from:today, to:today, sort:-1, direction:1, visible:[true,true,true] }
let current = dashboardData(state)
let noticeTimer
function notice(text) {
  clearTimeout(noticeTimer)
  $('.status').textContent = text
  noticeTimer = setTimeout(()=> $('.status').textContent = '', 2200)
}

function segment(id, names) {
  const group = $('#'+id)
  group.innerHTML = names.map((label,i)=>`<button aria-pressed="${i===state[id]}">${label}</button>`).join('')
  group.onclick = event => {
    const index = [...group.children].indexOf(event.target)
    if (index < 0 || state[id] === index) return
    state[id] = index
    if (id === 'view') {
      Object.assign(state,{time:0,byQueue:0,byOutcome:0,visible:[true,true,true],sort:-1})
      render()
      $('#view').children[index].focus({preventScroll:true})
    } else {
      ;[...group.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
      renderCharts()
    }
  }
}

function gauge(value) {
  return `<div class="gauge" aria-label="${value}%">
    <svg viewBox="0 0 60 60" aria-hidden="true" fill="none" stroke-width="4">
      <circle cx="30" cy="30" r="26" stroke="#e8e8e8"/>
      <circle cx="30" cy="30" r="26" stroke="var(--success)" pathLength="100" stroke-dasharray="${value} 100"/>
    </svg><span>${value}<small>%</small></span></div>`
}

function metric([label, value, trend, ratio]) {
  const delta = trend == null ? '' : `<div class="trend" title="Variação ilustrativa">${icon('arrow-circle-down')}${trend}%</div>`
  return `<div class="metric"><span>${label}</span><div class="amount"><strong>${value}</strong>${delta}</div></div>${ratio==null?'':gauge(ratio)}`
}

function renderStats() {
  const list = state.view ? integration(current).stats : current.stats
  const groups = state.view ? [[0],[1],[2,3,4],[5]] : [[0],[1],[2,3],[4],[5]]
  $('.stats').innerHTML = groups.map(group =>
    '<div class="metric-group">'+group.map(i=>metric(list[i])).join('')+'</div>'
  ).join('')
}

function renderTable() {
  const columns = state.view ? ['Integração','Fila','Envios','Falhas','Respostas'] :
    ['Agente','Atendimentos','Dias','Méd. Atend. / Dia','Msg. Enviadas','Msg. Recebidas','TMA']
  const rows = state.view ? integration(current).rows : [...current.rows]
  const {sort, direction} = state
  if (sort >= 0) rows.sort((a,b)=>{
    const result = !state.view && sort === 3 ? Number(a[sort].replace(',','.'))-Number(b[sort].replace(',','.')) :
      String(a[sort]).localeCompare(String(b[sort]),'pt-BR',{numeric:true})
    return result * direction
  })
  $('colgroup').innerHTML = columns.map((_,i)=>!state.view && (i===2||i===6) ?
    `<col style="width:${i===2?50:65}px">` : '<col>').join('')
  $('thead').innerHTML = '<tr>'+columns.map((name,i)=>{
    const order = i===sort ? ' aria-sort="'+(direction===1?'ascending':'descending')+'"' : ''
    return `<th scope="col"${order}><button data-sort="${i}">${name}</button></th>`
  }).join('')+'</tr>'
  $('tbody').innerHTML = rows.map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')
  $('.table-wrap').scrollTop = 0
  $('.empty').hidden = Boolean(rows.length)
}
$('thead').onclick = event=>{
  const value = event.target.dataset.sort
  if (value == null) return
  state.direction = state.sort===Number(value) ? -state.direction : 1
  state.sort=Number(value)
  renderTable()
  $('thead button[data-sort="'+value+'"]').focus({preventScroll:true})
}

function renderCharts() {
  const timeData = state.time ? current.daily : current.hourly
  const series = state.view ? ['Envios','Respostas','Falhas'] : ['Chats','Chamadas','Abandonadas']
  const colors = state.view ? ['var(--series-1)','var(--success)','var(--negative)'] : palette
  $('.key').innerHTML = series.map((label,i)=>
    `<button aria-pressed="${state.visible[i]}"><i style="background:${colors[i]}"></i>${label}</button>`
  ).join('')
  const totals=state.view ? integration(current).totals : [current.stats[0][1],Math.round(current.stats[0][1]*.14),Math.round(current.stats[0][1]*.04)]
  const seriesData=totals.map((n,i)=>({label:series[i],color:colors[i],values:split(n,timeData),visible:state.visible[i]}))
  bars($('#histogram'),seriesData,state.time)
  if (state.view) {
    pie($('#secondPie'),integration(current).pies[state.byOutcome])
    return
  }
  pie($('#firstPie'), state.byQueue ? current.channels : current.queues)
  pie($('#secondPie'), state.byOutcome ? current.outcomes : current.filters)
}
$('.key').onclick=event=>{
  const i=[...$('.key').children].indexOf(event.target.closest('button'))
  if (i<0) return
  state.visible[i]=!state.visible[i]
  renderCharts()
  $('.key').children[i].focus({preventScroll:true})
}
function render() {
  $('.dashboard').classList.toggle('is-integration',Boolean(state.view))
  segment('view',['Atendimentos','Integrações'])
  const label = state.view ? 'Mensagens' : 'Contatos'
  segment('time',[label+' por hora', label+' por dia do mês'])
  segment('byQueue',['Atendimentos por fila','Atendimentos por canal'])
  segment('byOutcome', state.view ? ['Envios por integração','Respostas por integração'] :
    ['Atend. por filtro da URA','Atend. por fechamento'])
  renderStats()
  renderTable()
  renderCharts()
}

function refresh(showNotice=false) {
  try {
    state.from = $('#from').value
    state.to = $('#to').value
    current = dashboardData(state)
  } catch (err) { notice(err.message); return }
  renderStats()
  renderTable()
  renderCharts()
  if (showNotice) {
    $('.refresh').classList.add('busy')
    setTimeout(()=>$('.refresh').classList.remove('busy'),520)
    notice('Painel atualizado com dados locais')
  }
}
$('.refresh').onclick=()=>refresh(true)
$('.range').onchange=()=>refresh()

const popup = $('.popup')
let trigger
function closePopup(returnFocus=false) {
  if (trigger) {
    trigger.setAttribute('aria-expanded','false')
    if (returnFocus) trigger.focus({preventScroll:true})
  }
  popup.hidden=true
  trigger=null
}

function openPopup(anchor, options, selected, choose, description='') {
  if (anchor===trigger) return closePopup(true)
  closePopup()
  trigger = anchor
  anchor.setAttribute('aria-expanded','true')
  const rect = anchor.getBoundingClientRect()
  const isSelect=selected!==null
  popup.setAttribute('role',isSelect?'listbox':options.length?'menu':'dialog')
  popup.setAttribute('aria-label',anchor.getAttribute('aria-label')||anchor.innerText)
  popup.style.width = isSelect ? rect.width+'px' : ''
  popup.style.maxHeight=(isSelect?Math.min(275,innerHeight-16):innerHeight-16)+'px'
  popup.innerHTML = options.map((opt,i)=>
    `<button role="${isSelect?'option':'menuitem'}"${isSelect?' aria-selected="'+(i===selected)+'"':''}>${esc(opt)}</button>`
  ).join('')+description
  popup.hidden=false
  const x = isSelect ? rect.left : rect.right-popup.offsetWidth
  popup.style.left = Math.max(8,Math.min(x,innerWidth-popup.offsetWidth-8))+'px'
  popup.style.top = (rect.bottom+popup.offsetHeight<innerHeight ? rect.bottom : Math.max(4, rect.top-popup.offsetHeight))+'px'
  const buttons = [...popup.querySelectorAll('button')]
  buttons.forEach((button,i)=>button.onclick=()=>{
    closePopup(true)
    choose(i)
  })
  if (buttons.length) {
    buttons[selected||0].focus({preventScroll:true})
    popup.scrollTop=Math.max(0,48*(selected-2))
  }
}

for (const [key,options] of [['queue',queueOptions],['period',()=>periods]]) {
  const control=$('#'+key)
  control.onclick = ()=>openPopup(control,options(),state[key],index=>{
    state[key]=index
    control.querySelector('span').textContent=options()[index]
    $('.range').hidden=state.period!==8
    refresh()
  })
}

document.addEventListener('pointerdown',e=>{
  if (!popup.hidden && !popup.contains(e.target) && !trigger.contains(e.target)) closePopup()
})
document.addEventListener('keydown',e=>{
  if (popup.hidden) return
  if (e.key==='Escape') return closePopup(true)
  if (e.key==='Tab') return closePopup()
  const list=[...popup.querySelectorAll('button')]
  if (list.length && (e.key==='ArrowDown'||e.key==='ArrowUp')) {
    e.preventDefault()
    const next=list.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)
    list[(next+list.length)%list.length].focus()
  }
})
window.addEventListener('resize',()=>closePopup())
window.addEventListener('scroll',()=>closePopup())

const tooltip=$('.tip')
$('.dashboard').addEventListener('pointermove',e=>{
  const target=e.target.closest('[data-tip]')
  tooltip.hidden=!target
  if (!target) return
  tooltip.textContent=target.dataset.tip
  tooltip.style.left=Math.max(5,Math.min(e.clientX+12,innerWidth-tooltip.offsetWidth-8))+'px'
  tooltip.style.top=Math.max(5,e.clientY-36)+'px'
})
$('.dashboard').addEventListener('pointerleave',()=>tooltip.hidden=true)
render()
const observer = new ResizeObserver(renderCharts)
document.querySelectorAll('.plot').forEach(el=>observer.observe(el))

function syncDashboard(){
  if(!queueOptions()[state.queue])state.queue=0
  $('#queue span').textContent=queueOptions()[state.queue]
  refresh()
}
mount({notice,openPopup,closePopup,syncDashboard,resetView:()=>{state.view=0;render()}})
