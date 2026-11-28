/* Builds the flat statement PDF in memory and hands it to the phone's share sheet (WhatsApp etc.). Loaded on demand. */
window.rrBuildPdf = function (d) {
  const { jsPDF } = window.jspdf;
  const fmt = n => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
  const cr = n => (n < 0 ? fmt(n) + ' Cr' : fmt(n));
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.addFileToVFS('rr-reg.ttf', window.RR_FONT_REG); doc.addFont('rr-reg.ttf', 'RR', 'normal');
  doc.addFileToVFS('rr-bold.ttf', window.RR_FONT_BOLD); doc.addFont('rr-bold.ttf', 'RR', 'bold');
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 40;
  const years = d.years.map(y => y.year);
  const pending = d.due > 0 ? fmt(d.due) : d.due < 0 ? fmt(d.due) + ' advance' : 'Nil';
  let y = M + 10;
  doc.setFont('RR', 'bold'); doc.setFontSize(16); doc.text('Rituraj Regency – Maintenance Statement', M, y);
  y += 22; doc.setFontSize(11); doc.text('Flat ' + d.flat + (d.name ? ' · ' + d.name : ''), M, y);
  y += 16; doc.setFont('RR', 'normal'); doc.setFontSize(9);
  doc.text('Years: ' + years.join(', ') + '   ·   Printed ' + new Date().toLocaleDateString('en-IN'), M, y);
  y += 24; doc.setFont('RR', 'bold'); doc.setFontSize(13); doc.text('Pending now: ' + pending, M, y);
  y += 12;
  let gB = 0, gP = 0;
  d.years.forEach(yr => {
    gB += yr.tB; gP += yr.tR;
    if (y > H - 140) { doc.addPage(); y = M; }
    doc.setFont('RR', 'bold'); doc.setFontSize(12);
    doc.text(yr.year + (yr.name ? ' · ' + yr.name : ''), M, y + 16);
    if (!yr.rows.length) { doc.setFont('RR', 'normal'); doc.setFontSize(9); doc.text('No bills or payments recorded for this year yet.', M, y + 34); y += 50; return; }
    doc.autoTable({
      startY: y + 24, margin: { left: M, right: M, bottom: 40 },
      head: [['Month', 'Old due', 'Billed', 'Paid', 'Pending', 'Note']],
      body: yr.rows.map(r => [r.m + ' ' + yr.year, cr(r.old), fmt(r.billed), fmt(r.paid), cr(r.bal), r.note || '']),
      foot: [['Year total', '', fmt(yr.tB), fmt(yr.tR), '', '']],
      styles: { font: 'RR', fontSize: 9, cellPadding: 4, overflow: 'linebreak' },
      headStyles: { fillColor: [15, 76, 74], textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [238, 243, 242], textColor: 20, fontStyle: 'bold' },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { cellWidth: 140 } }
    });
    y = doc.lastAutoTable.finalY + 22;
  });
  if (d.years.length > 1) {
    if (y > H - 60) { doc.addPage(); y = M; }
    doc.setFont('RR', 'bold'); doc.setFontSize(10);
    doc.text('Selected years: billed ' + fmt(gB) + '  ·  paid ' + fmt(gP), M, y);
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFont('RR', 'normal'); doc.setFontSize(8);
    doc.text('Rituraj Regency · Flat ' + d.flat + ' · Page ' + i + ' of ' + pages, W / 2, H - 20, { align: 'center' });
  }
  const fname = 'Flat-' + d.flat + '_Statement_' + years.join('-') + '.pdf';
  const file = new File([doc.output('blob')], fname, { type: 'application/pdf' });
  const text = 'Rituraj Regency – maintenance statement for Flat ' + d.flat + ' (' + years.join(', ') + '). Pending now: ' + pending + '.';
  return { doc, file, fname, text, pending };
};

window.rrSharePdf = async function (d) {
  const { doc, file, fname, text } = window.rrBuildPdf(d);
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: 'Maintenance statement – Flat ' + d.flat, text });
    return;
  }
  /* Fallback for devices that cannot share a file: save the PDF and open WhatsApp with the message */
  doc.save(fname);
  window.open('https://wa.me/?text=' + encodeURIComponent(text + ' (The PDF was saved on this device; please attach it.)'), '_blank');
};
