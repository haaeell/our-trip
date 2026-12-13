import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { dateLabel, money, tripRecap } from './domain.js'

const green = [36, 68, 56]
const muted = [98, 107, 101]
const pale = [232, 240, 234]

export function downloadRecapPdf(data) {
  const { trip, categories, itineraries, expenses, checklists } = data
  const recap = tripRecap(trip, itineraries, expenses, categories)
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const width = pdf.internal.pageSize.getWidth()
  const margin = 16
  const right = width - margin
  pdf.setFillColor(...green)
  pdf.rect(0, 0, width, 57, 'F')
  pdf.setTextColor(255, 255, 255)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(11)
  pdf.text('OUR TRIP', margin, 17)
  pdf.setFontSize(22)
  pdf.text('Rekap perjalanan', margin, 30)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  pdf.text(pdf.splitTextToSize(`${trip.name}  |  ${trip.destination}`, width - margin * 2), margin, 39)
  pdf.text(`${dateLabel(trip.start_date)} - ${dateLabel(trip.end_date)}`, margin, 51)

  const section = (title, y) => {
    pdf.setTextColor(...green)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(12)
    pdf.text(title, margin, y)
  }
  const table = (head, body, startY, options = {}) => autoTable(pdf, {
    head: [head], body, startY, margin: { left: margin, right: margin },
    theme: 'striped', styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 3, textColor: [34, 34, 34], lineColor: [227, 230, 224], overflow: 'linebreak' },
    headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 247] },
    ...options
  })

  section('Ringkasan keuangan', 68)
  table(['Ukuran', 'Nilai'], [
    ['Budget trip', money(recap.budget)],
    ['Estimasi seluruh kegiatan', money(recap.estimated)],
    ['Realisasi pengeluaran', money(recap.actual)],
    ['Sisa budget aktual', money(recap.actualRemaining)],
    ['Sisa estimasi kegiatan yang direncanakan', money(recap.remainingEstimate)],
    ['Proyeksi total pengeluaran', money(recap.projected)],
    ['Proyeksi sisa budget', money(recap.projectedRemaining)]
  ], 73, { columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } } })
  let y = pdf.lastAutoTable.finalY + 10
  pdf.setTextColor(...muted)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.text('Proyeksi = realisasi + sisa estimasi kegiatan berstatus direncanakan.', margin, y)
  y += 11

  section('Rincian per hari', y)
  table(['Hari', 'Estimasi', 'Realisasi', 'Selisih', 'Proyeksi', 'Agenda'], recap.days.map((day, index) => [
    `${index + 1}. ${dateLabel(day.date, { day: 'numeric', month: 'short', year: 'numeric' })}`,
    money(day.estimate), money(day.actual), money(day.difference), money(day.projected), `${day.done}/${day.activities} selesai`
  ]), y + 5, { styles: { fontSize: 7.2, cellPadding: 2.4 } })
  y = pdf.lastAutoTable.finalY + 11

  if (y > 257) { pdf.addPage(); y = 19 }
  section('Pengeluaran menurut kategori', y)
  table(['Kategori', 'Estimasi kegiatan', 'Realisasi'], recap.categoryTotals.map(item => [item.name, money(item.estimate), money(item.actual)]), y + 5,
    { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } } })
  y = pdf.lastAutoTable.finalY + 11
  if (y > 246) { pdf.addPage(); y = 19 }
  section('Kemajuan dan transaksi lain', y)
  table(['Ukuran', 'Nilai'], [
    ['Agenda selesai / seluruhnya', `${recap.done} / ${recap.activityCount}`],
    ['Agenda dilewati', String(recap.skipped)],
    ['Checklist selesai / seluruhnya', `${checklists.filter(item => item.is_checked).length} / ${checklists.length}`],
    ['Jumlah transaksi', String(recap.transactionCount)],
    ['Transaksi tanpa tautan kegiatan', money(recap.unlinked)],
    ['Transaksi sebelum tanggal trip', money(recap.before)],
    ['Transaksi sesudah tanggal trip', money(recap.after)]
  ], y + 5, { columnStyles: { 1: { halign: 'right' } } })

  pdf.addPage()
  section('Daftar kegiatan', 19)
  const activityRows = [...itineraries].sort((a, b) => `${a.activity_date}${a.start_time}`.localeCompare(`${b.activity_date}${b.start_time}`)).map(item => [
      `${dateLabel(item.activity_date, { day: 'numeric', month: 'short' })} ${item.start_time}-${item.end_time}`,
      item.title, { planned: 'Direncanakan', done: 'Selesai', skipped: 'Dilewati' }[item.status] || item.status,
      money(item.estimated_cost), money(expenses.filter(expense => expense.itinerary_id === item.id).reduce((sum, expense) => sum + expense.amount, 0))
    ])
  table(['Tanggal / jam', 'Kegiatan', 'Status', 'Estimasi', 'Aktual terkait'], activityRows.length ? activityRows : [['-', 'Belum ada kegiatan', '-', '-', '-']], 24,
    { styles: { fontSize: 7.5, cellPadding: 2.6 }, columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } } })

  pdf.addPage()
  section('Daftar transaksi', 19)
  const transactionRows = [...expenses].sort((a, b) => b.expense_date.localeCompare(a.expense_date)).map(item => [
    dateLabel(item.expense_date, { day: 'numeric', month: 'short', year: 'numeric' }), item.title,
    categories[item.category] || 'Tanpa kategori', item.itinerary_id ? (itineraries.find(activity => activity.id === item.itinerary_id)?.title || 'Kegiatan tidak ditemukan') : 'Tanpa kegiatan', money(item.amount)
  ])
  table(['Tanggal', 'Pengeluaran', 'Kategori', 'Kegiatan', 'Nominal'], transactionRows.length ? transactionRows : [['-', 'Belum ada transaksi', '-', '-', '-']], 24,
    { styles: { fontSize: 7.5, cellPadding: 2.6 }, columnStyles: { 4: { halign: 'right' } } })

  const count = pdf.internal.getNumberOfPages()
  for (let page = 1; page <= count; page++) {
    pdf.setPage(page)
    pdf.setDrawColor(...pale)
    pdf.line(margin, 282, right, 282)
    pdf.setTextColor(...muted)
    pdf.setFontSize(8)
    pdf.text('Our Trip - Rekap pribadi', margin, 288)
    pdf.text(`${page} / ${count}`, right, 288, { align: 'right' })
  }
  const filename = `rekap-${trip.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'perjalanan'}.pdf`
  pdf.save(filename)
}
