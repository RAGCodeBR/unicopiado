// Amostra da tela. Nomes e distribuições individuais são fictícios.
export const queues = ['Todas', 'CENTRAL', 'UNIDADE NORTE', 'INSTAGRAM', 'UNIDADE SUL']
export const periods = ['Hoje', 'Ontem', 'Esta semana', 'Semana anterior', 'Este mês', 'Mês anterior', 'Últimos 30 dias', 'Últimos 365 dias', 'Personalizado']

export const agents = ['Igor', 'Amanda', 'Lauro', 'Arthuro', 'Gabriel', 'Ourciolo', 'Tiphanie']
const queueCounts = [83, 38, 16, 7]
const hourly = [0, 0, 0, 0, 0, 0, 4, 9, 25, 34, 43, 29, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
const counts = [27, 26, 18, 21, 20, 15, 17]
const duration = [1280, 1590, 1910, 1260, 1550, 2020, 1540]

export const dateString = d => [d.getFullYear(), d.getMonth()+1, d.getDate()].map(n => String(n).padStart(2,'0')).join('-')
export function interval(period, from, to, today = new Date()) {
  const change = n => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n)
  const monday = -(today.getDay() + 6) % 7
  const first = 1 - today.getDate()
  const ranges = [
    [today, today], [change(-1), change(-1)], [change(monday), today],
    [change(monday - 7), change(monday - 1)], [change(first), today],
    [new Date(today.getFullYear(),today.getMonth()-1,1), change(first-1)],
    [change(-29), today], [change(-364), today],
    [new Date(from + 'T12:00:00'), new Date(to + 'T12:00:00')]
  ]
  return ranges[period].map(d => Date.parse(dateString(d) + 'T00:00:00Z') / 86400000)
}

// Distribuir os totais em inteiros preserva a soma ao trocar de gráfico.
export function split(total, weights) {
  const sum = weights.reduce((a,b) => a + b, 0)
  let cumulative = 0, previous = 0
  return weights.map(weight => {
    cumulative += weight
    const next = Math.round(total * cumulative / (sum || 1))
    const part = next - previous
    previous = next
    return part
  })
}
const decimal = n => n.toFixed(1).replace('.', ',')
function time(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2,'0')).join(':')
}

export function sample({queue, period, from, to}, today = new Date()) {
  const [start, end] = interval(period, from, to, today)
  const days = end - start + 1
  if (!Number.isFinite(days) || days < 1 || days > 3660) throw Error('Escolha um intervalo válido de até 10 anos.')
  const now = interval(0, from, to, today)[0]
  const daily = Array(31).fill(0)
  let total = 0
  for (let day = start; day <= end; day++) {
    const dailyTotal = day > now ? 0 : day === now ? 144 : 180 + Math.round(35 * Math.cos(day))
    const value = queue ? split(dailyTotal,queueCounts)[queue-1] : dailyTotal
    total += value
    daily[new Date(day * 86400000).getUTCDate() - 1] += value
  }
  const customers = Math.round(total * 106 / 144)
  const sent = Math.round(total * 802 / 144)
  const received = Math.round(total * 744 / 144)
  const distribution = split(total, counts)
  const out = split(sent,distribution)
  const incoming = split(received,distribution)
  const rows = agents.flatMap((agent,i) => {
    const volume = distribution[i]
    const worked = Math.min(days, volume)
    return volume ? [[agent,volume,worked,decimal(volume/worked),out[i],incoming[i],time(duration[i])]] : []
  })
  const queuesData = queue ? queueCounts.map((_,i) => i===queue-1 ? total : 0) : split(total,queueCounts)
  const instagram = queuesData[2]
  return {
    rows,
    stats: [
      ['Atendimentos',total,65],
      ['Clientes únicos',customers,62,Math.round(100*customers/(total||1))],
      ['Mensagens enviadas',sent,61],
      ['Mensagens recebidas',received,67],
      ['Méd. atend. / agente',decimal(total/(rows.length||1)),56],
      ['TMA',time(Math.round(distribution.reduce((sum,n,i) => sum + n * duration[i],0) / (total||1)))]
    ],
    hourly: split(total,hourly), daily,
    queues: [queues.slice(1), queuesData],
    channels: [['WHATSAPP','INSTAGRAM'],[total-instagram, instagram]],
    filters: [['central','unidade norte','Sem filtro','unidade sul'],split(total,[69,38,30,7])],
    outcomes: [['Resolvido','Encerrado','Sem retorno'],split(total,[75,33,19])]
  }
}

export function integration(report) {
  const labels=['Recepção','Retornos','Confirmação']
  const total=Math.round(report.stats[2][1]*.32)
  const deliveries=split(total,[58,29,13])
  const valid=report.queues[0].filter((_,i)=>report.queues[1][i]>0)
  const allRows=deliveries.map((n,i)=>[labels[i],valid[i%valid.length]||'Todas',n,Math.round(n*.04),Math.round(n*.61)])
  const rows=allRows.filter(r=>r[2])
  const sum=col=>rows.reduce((s,r)=>s+r[col],0)
  const failures=sum(3), replies=sum(4), invalid=Math.round(failures*.6)
  const pct=n=>Math.round(n*100/(total||1))
  return {
    rows,stats:[
      ['Total de mensagens',total],['Enviadas com sucesso',total-failures,null,pct(total-failures)],
      ['Problemas com o número',invalid],['Outros problemas',failures-invalid],
      ['Total de falhas',failures,null,pct(failures)],['Mensagens respondidas',replies,null,pct(replies)]
    ],
    totals:[total,replies,failures],
    pies:[[labels,deliveries],[labels,allRows.map(r=>r[4])]]
  }
}
