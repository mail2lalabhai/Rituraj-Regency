/* Builds statement and payment receipt PDFs in memory for the phone's share sheet. Loaded on demand. */
const addRrFonts = doc => {
  doc.addFileToVFS('rr-reg.ttf', window.RR_FONT_REG); doc.addFont('rr-reg.ttf', 'RR', 'normal');
  doc.addFileToVFS('rr-bold.ttf', window.RR_FONT_BOLD); doc.addFont('rr-bold.ttf', 'RR', 'bold');
  doc.addFileToVFS('rr-hindi-reg.ttf', window.RR_HINDI_FONT_REG); doc.addFont('rr-hindi-reg.ttf', 'RRHindi', 'normal');
  doc.addFileToVFS('rr-hindi-bold.ttf', window.RR_HINDI_FONT_BOLD); doc.addFont('rr-hindi-bold.ttf', 'RRHindi', 'bold');
};
const RR_ADDRESS = 'Plot 48, Sampat Hills, Bicholi Mardana, Indore - 452016';
let rrPdfLogoData = null;
function rrPdfLogo() {
  if (rrPdfLogoData) return rrPdfLogoData;
  const image = document.querySelector('.site-brand-logo');
  if (!image || !image.complete || !image.naturalWidth) throw new Error('RR logo is not loaded. Reload the page and try again.');
  const canvas = document.createElement('canvas'), size = 256;
  canvas.width = size; canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not prepare the RR logo for the PDF.');
  context.drawImage(image, 0, 0, size, size);
  rrPdfLogoData = canvas.toDataURL('image/png');
  return rrPdfLogoData;
}
function addBrandHeader(doc, x, y, title) {
  doc.addImage(rrPdfLogo(), 'PNG', x, y, 50, 50);
  doc.setFont('RR', 'bold'); doc.setFontSize(14); doc.text('Rituraj Regency', x + 62, y + 14);
  doc.setFont('RR', 'normal'); doc.setFontSize(8); doc.text(RR_ADDRESS, x + 62, y + 29);
  doc.setFont('RR', 'bold'); doc.setFontSize(12); doc.text(title, x + 62, y + 47);
}

window.rrBuildPdf = function (d) {
  const { jsPDF } = window.jspdf;
  const fmt = n => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
  const cr = n => (n < 0 ? fmt(n) + ' Cr' : fmt(n));
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  addRrFonts(doc);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 40;
  const years = d.years.map(y => y.year);
  const pending = d.due > 0 ? fmt(d.due) : d.due < 0 ? fmt(d.due) + ' advance' : 'Nil';
  addBrandHeader(doc, M, 26, 'Maintenance Statement');
  let y = M + 66;
  doc.setFont('RR', 'bold'); doc.setFontSize(11); doc.text('Flat ' + d.flat + (d.name ? ' · ' + d.name : ''), M, y);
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

window.rrBuildReceiptPdf = function (r) {
  const { jsPDF } = window.jspdf;
  const fmt = n => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
  const dueEn = r.due > 0 ? fmt(r.due) : r.due < 0 ? fmt(r.due) + ' advance' : 'Nil';
  const dueHi = r.due > 0 ? fmt(r.due) : r.due < 0 ? fmt(r.due) + ' अग्रिम' : 'शून्य';
  const modes = { Cash: ['Cash', 'नकद'], UPI: ['UPI', 'यूपीआई'], Cheque: ['Cheque', 'चेक'], Other: ['Other', 'अन्य'] };
  const mode = modes[r.mode] || modes.Other;
  const enMonths = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const hiMonths = ['जनवरी','फ़रवरी','मार्च','अप्रैल','मई','जून','जुलाई','अगस्त','सितंबर','अक्टूबर','नवंबर','दिसंबर'];
  const monthEn = enMonths[r.month], monthHi = hiMonths[r.month];
  const dateParts = String(r.dateTxt).match(/^(\d{2})-([A-Za-z]{3})-(\d{2})$/);
  const dateMonth = dateParts && enMonths.findIndex(m => m.slice(0, 3).toLowerCase() === dateParts[2].toLowerCase());
  if (!dateParts || dateMonth < 0) throw new Error('Unsupported payment date format for Hindi receipt.');
  const dateTxtHi = dateParts[1] + '-' + hiMonths[dateMonth] + '-' + dateParts[3];
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  addRrFonts(doc);
  const M = 48, W = doc.internal.pageSize.getWidth();
  const tableWidth = W - M * 2, labelWidth = tableWidth * 0.3, languageWidth = (tableWidth - labelWidth) / 2;
  addBrandHeader(doc, M, 24, 'Payment Receipt');
  doc.setFont('RRHindi', 'bold'); doc.setFontSize(9); doc.text('भुगतान रसीद', M + 62, 83);
  let y = 100;
  doc.setDrawColor(15, 76, 74); doc.setLineWidth(1); doc.line(M, y, W - M, y);
  y += 20;
  const body = [
    [{ content: 'Flat No.', styles: { fontStyle: 'bold' } }, { content: String(r.flat), colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
    [{ content: 'Receipt No.', styles: { fontStyle: 'bold' } }, { content: String(r.receipt), colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
    ['Month', monthEn + ' ' + r.year, { content: 'माह: ' + monthHi + ' ' + r.year, styles: { font: 'RRHindi' } }],
    ['Amount received', fmt(r.paid) + ' via ' + mode[0] + ' on ' + r.dateTxt,
      { content: 'प्राप्त राशि: ' + dateTxtHi + ' को ' + mode[1] + ' से ' + fmt(r.paid), styles: { font: 'RRHindi' } }],
    ...(r.prev > 0 ? [['Total received', fmt(r.total), { content: 'इस माह कुल प्राप्त राशि: ' + fmt(r.total), styles: { font: 'RRHindi' } }]] : []),
    ['Pending balance', dueEn, { content: 'बकाया राशि: ' + dueHi, styles: { font: 'RRHindi' } }]
  ];
  doc.autoTable({
    startY: y, margin: { left: M, right: M, bottom: 40 },
    head: [['Particular', 'English', { content: 'हिन्दी', styles: { font: 'RRHindi' } }]],
    body,
    styles: { font: 'RR', fontSize: 10, cellPadding: 8, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [15, 76, 74], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: labelWidth, fontStyle: 'bold' }, 1: { cellWidth: languageWidth }, 2: { cellWidth: languageWidth } }
  });
  y = doc.lastAutoTable.finalY + 24;
  doc.setFont('RR', 'normal'); doc.setFontSize(10);
  const thanksEn = 'Thank you |';
  doc.text(thanksEn, M, y);
  doc.setFont('RRHindi', 'normal');
  doc.text('धन्यवाद', M + doc.getTextWidth(thanksEn) + 4, y);
  const safeReceipt = String(r.receipt).replace(/[^\w-]/g, '-');
  const fname = 'Receipt-' + String(r.flat).replace(/[^\w-]/g, '-') + '-' + safeReceipt + '.pdf';
  const file = new File([doc.output('blob')], fname, { type: 'application/pdf' });
  const text = 'Rituraj Regency payment receipt for Flat ' + r.flat + ', receipt ' + r.receipt + '.';
  return { doc, file, fname, text };
};

window.rrShareReceiptPdf = async function (r) {
  const { file, text } = window.rrBuildReceiptPdf(r);
  if (!navigator.share || !navigator.canShare || !navigator.canShare({ files: [file] })) {
    throw new Error('This browser cannot share PDF files. Try Chrome or Safari on a phone, or use the WhatsApp text receipt button.');
  }
  await navigator.share({ files: [file], title: 'Payment receipt – Flat ' + r.flat, text });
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
