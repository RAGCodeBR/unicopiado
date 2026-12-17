import {esc} from './ui.js'
export const palette = [1,2,3,4].map(n=>'var(--series-'+n+')')

const sliceColor = i => palette[i] || 'hsl('+((i*51)%360)+' 45% 48%)'

function draw(element, label, content) {
  const w = element.clientWidth, h = element.clientHeight
  element.innerHTML = '<svg width="' + w + '" height="' + h + '" role="img" aria-label="' + label + '">' + content + '</svg>'
}
function axisStep(n) {
  const pow = 10 ** Math.floor(Math.log10(n))
  return [1,2,5,10].find(k => k * pow >= n) * pow
}

export function bars(el, series, perDay) {
  const w = el.clientWidth, h = el.clientHeight
  if (w < 60 || h < 60) return
  const active=series.filter(s=>s.visible)
  const values=series[0].values
  const peak = Math.max(0,...active.flatMap(s=>s.values))
  const step = axisStep(Math.max(1, peak / (h >= 200 ? 4 : 2)))
  const high = Math.ceil(peak / step) * step
  const left = high > 999 ? 38 : high > 99 ? 31 : high ? 24 : 19
  const top = 7.5, base = h - 23.5
  const space = (w-left)/values.length
  const width = Math.max(1,space*.78/(active.length||1))
  const ticks = Math.max(1, Math.ceil(29 / space))
  const lines = ['M' + left + ' ' + base + 'H' + w]
  const items = []
  for (let n=0; n<=high; n+=step) {
    const y = Math.floor(base - (base-top)*n/(high||1)) + .5
    lines.push('M'+(left-6)+' '+y+'h7')
    items.push(`<text x="${left-11}" y="${y+3.5}" text-anchor="end">${n}</text>`)
  }
  values.forEach((value,i) => {
    const mid = left + (i+.5)*space
    const label = perDay ? String(i+1).padStart(2,'0') : String(i).padStart(2,'0')+'h'
    if (i < values.length-1) lines.push('M'+(Math.round(left+(i+1)*space)+.5)+' '+base+'v6')
    if (!(i%ticks)) items.push(`<text x="${mid}" y="${h-3}" text-anchor="middle">${label}</text>`)
    active.forEach(({values:points,label:name,color},index)=>{
      if(!points[i]) return
      const barHeight=Math.max(1,Math.floor((base-top)*points[i]/high))
      const x=mid-width*active.length/2+index*width
      items.push(`<rect x="${x}" y="${Math.floor(base)-barHeight}" width="${Math.max(.6,width-.7)}" height="${barHeight}"
        rx="${Math.min(3,width/4)}" fill="${color}" data-tip="${label} · ${name}: ${points[i]}"/>`)
    })
  })
  draw(el, perDay?'Contatos por dia do mês':'Contatos por hora',
    `<path d="${lines.join(' ')}" stroke="var(--edge)" fill="none"/>`+items.join(''))
}

export function pie(el, [labels, values]) {
  const w = el.clientWidth, h = el.clientHeight
  if (w < 80 || h < 60) return
  const sum = values.reduce((a,b)=>a+b,0)
  if (!sum) { el.replaceChildren(); return }
  const legendWidth = Math.min(w-100, labels.some(l=>l.length>16) ? 147 : 98)
  const x = w-legendWidth
  const cx = Math.round((x-8)/2), cy = Math.round(h/2), r = Math.min(cx,cy)
  const items = []
  let angle = 0
  values.forEach((value, i) => {
    if (!value) return
    const start = angle
    angle += 2*Math.PI*value/sum
    const color = sliceColor(i)
    const tip = `${esc(labels[i])} · ${value} (${(100*value/sum).toFixed(1).replace('.',',')}%)`
    const xy = a => [cx+r*Math.cos(a),cy+r*Math.sin(a)].join(' ')
    if (value === sum) {
      items.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" data-tip="${tip}"/>`)
    } else {
      items.push(`<path d="M${cx} ${cy} L${xy(start)} A${r} ${r} 0 ${value>sum/2?1:0} 1 ${xy(angle)} Z" fill="${color}" stroke="${color}" stroke-width=".3" data-tip="${tip}"/>`)
    }
  })
  labels.forEach((label,i)=>{
    items.push(`<g transform="translate(${x} ${9+21*i})" data-tip="${esc(label)} · ${values[i]}">
      <rect width="12" height="12" fill="${sliceColor(i)}"/><text x="19" y="10">${esc(label.length>23?label.slice(0,21)+'…':label)}</text></g>`)
  })
  draw(el, labels.map((s,i)=>esc(s)+' '+values[i]).join(', '),items.join(''))
}
