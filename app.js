const get = id => document.getElementById(id)
const inputs = [...document.querySelectorAll('input')]
const key = 'fund-cycles.inputs.v1'
const today = new Date()
get('startDate').valueAsNumber = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
try {
  const values = JSON.parse(localStorage.getItem(key))
  for (const field of inputs) {
    if (typeof values?.[field.id] === 'string') field.value = values[field.id]
  }
} catch {}

function read(id, decimals) {
  const value = get(id).value.trim().replace(/[٠-٩۰-۹]/g, n => n.charCodeAt(0) % 16)
    .replace(/[٫،,]/g,'.')
  const [whole, fraction=''] = value.split('.')
  if (!/^(?:[0-9]+[.]?[0-9]*|[.][0-9]+)$/.test(value) || fraction.length > decimals || (!decimals && value.includes('.'))) {
    throw new Error(decimals ? 'أدخل قيمة موجبة أو صفراً. المبالغ تقبل منزلتين عشريتين والنسبة تقبل ست منازل.' : 'أدخل عدداً صحيحاً للأيام والدورات.')
  }
  return BigInt(whole + fraction.padEnd(decimals,'0'))
}

function money(cents) {
  return '$' + (cents/100n).toLocaleString('en-US') + '.' + String(cents%100n).padStart(2,'0')
}

function calculate() {
  const initial = read('start',2)
  const rate = read('rate',6)
  const days = read('days',0)
  const count = Number(read('count',0))
  const extra = read('extra',2)
  const startDate = get('startDate').valueAsNumber
  if (!Number.isFinite(startDate)) throw new Error('اختر تاريخ البداية.')
  // Date inputs use UTC midnight, so daylight saving cannot shift a cycle by a day.
  const cycleMs = Number(days) * 86400000
  if (startDate + count * cycleMs > Date.UTC(9999,11,31)) throw new Error('تاريخ انتهاء الدورات يتجاوز سنة 9999.')
  if (days < 1n || count < 1 || count > 10000) throw new Error('أدخل يوماً واحداً على الأقل وعدد دورات بين 1 و10,000.')
  let balance = initial
  const rows = []
  const points = [initial]
  for (let i=1; i<=count; i++) {
    const deposit = i === 1 ? 0n : extra
    const opening = balance + deposit
    // Integer cents and millionths of a percent. Drop fractional cents once per cycle.
    const gain = opening * rate * days / 100000000n
    balance = opening + gain
    if (balance >= 10n**23n) throw new Error('الرصيد كبير جداً للعرض. خفّض النسبة أو عدد الدورات.')
    points.push(balance)
    const endDate = new Date(startDate + i * cycleMs).toISOString().slice(0,10).split('-').reverse().join('/')
    rows.push('<tr><td>'+i+'</td><td>'+endDate+'</td><td>'+money(deposit)+'</td><td>'+money(opening)+'</td><td>+'+money(gain)+'</td><td>'+money(balance)+'</td></tr>')
  }
  const paid = initial + extra * BigInt(count-1)
  get('total').textContent = money(balance)
  get('profit').textContent = money(balance-paid)
  get('paid').textContent = money(paid)
  get('period').textContent = 'عدد الأيام ' + days * BigInt(count)
  get('end').textContent = 'الدورة ' + count
  document.querySelector('tbody').innerHTML = rows.join('')
  const coords = points.map((point,i) => [5+490*i/count,110-100*Number(point-initial)/Number(balance-initial || 1n)])
  const path = 'M'+coords.join(' L')
  get('line').setAttribute('d',path)
  get('area').setAttribute('d',path+' V125 H5 Z')
  get('dots').innerHTML = coords.map(([x,y],i) => count<=16 || !i || i===count ?
    '<circle cx="'+x+'" cy="'+y+'" r="4"><title>'+money(points[i])+'</title></circle>' : '').join('')
}

function refresh() {
  try {
    localStorage.setItem(key,JSON.stringify(Object.fromEntries(inputs.map(field=>[field.id,field.value]))))
    get('saved').textContent = '✓ تم الحفظ تلقائياً على هذا الجهاز'
  } catch {
    get('saved').textContent = 'تعذّر حفظ البيانات في المتصفح'
  }
  try {
    calculate()
    get('error').hidden = true
    get('detail').hidden = get('results').hidden = false
  } catch (error) {
    get('error').textContent = error.message
    get('error').hidden = false
    get('detail').hidden = get('results').hidden = true
  }
}
inputs.forEach(field=>field.addEventListener('input',refresh))
refresh()

let promptEvent
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  promptEvent = event
})
get('install').onclick = () => {
  if (!promptEvent) return document.querySelector('dialog').showModal()
  promptEvent.prompt()
  promptEvent = null
}
window.addEventListener('appinstalled',()=>get('install').hidden=true)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
