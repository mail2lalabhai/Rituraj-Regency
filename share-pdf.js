/* Builds statement and payment receipt PDFs in memory for the phone's share sheet. Loaded on demand. */
const addRrFonts = doc => {
  doc.addFileToVFS('rr-reg.ttf', window.RR_FONT_REG); doc.addFont('rr-reg.ttf', 'RR', 'normal');
  doc.addFileToVFS('rr-bold.ttf', window.RR_FONT_BOLD); doc.addFont('rr-bold.ttf', 'RR', 'bold');
};
const RR_ADDRESS = 'Plot 48, Sampat Hills, Bicholi Mardana, Indore - 452016';
let rrPdfLogoData = null;
let rrHindiCanvasFontPromise = null;
const RR_HINDI_CSS_PX_PER_PT = 4 / 3;
const RR_HINDI_RENDER_SCALE = 3;

function loadRrHindiCanvasFonts() {
  if (!rrHindiCanvasFontPromise) {
    rrHindiCanvasFontPromise = Promise.all([
      [window.RR_HINDI_FONT_REG, 'normal'],
      [window.RR_HINDI_FONT_BOLD, 'bold']
    ].map(async ([encoded, weight]) => {
      const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
      const face = new FontFace('RRHindiCanvas', bytes, { weight });
      document.fonts.add(await face.load());
    })).catch(error => {
      rrHindiCanvasFontPromise = null;
      throw new Error('Could not load Hindi fonts for the receipt PDF: ' + error.message);
    });
  }
  return rrHindiCanvasFontPromise;
}

function rrHindiImage(text, fontSizePt, bold, maxWidthPt, color) {
  const measureContext = document.createElement('canvas').getContext('2d');
  if (!measureContext) throw new Error('Could not prepare Hindi text for the receipt PDF.');
  const font = (bold ? 'bold ' : '') + fontSizePt + 'pt RRHindiCanvas';
  measureContext.font = font;
  const maxWidthPx = maxWidthPt == null ? Infinity : maxWidthPt * RR_HINDI_CSS_PX_PER_PT;
  const lines = [];
  let line = '';
  String(text).split(/\s+/).forEach(word => {
    const candidate = line ? line + ' ' + word : word;
    if (line && measureContext.measureText(candidate).width > maxWidthPx) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  });
  if (line) lines.push(line);
  if (!lines.length) lines.push('');

  const metrics = lines.map(value => measureContext.measureText(value));
  const fontSizePx = fontSizePt * RR_HINDI_CSS_PX_PER_PT;
  const ascent = Math.max(...metrics.map(m => Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : fontSizePx * 0.8));
  const descent = Math.max(...metrics.map(m => Number.isFinite(m.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : fontSizePx * 0.3));
  const lineHeightPx = fontSizePx * 1.3, paddingPx = 2;
  const widthPx = Math.max(...metrics.map(m => m.width), 1) + paddingPx * 2;
  const heightPx = paddingPx * 2 + ascent + descent + lineHeightPx * (lines.length - 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(widthPx * RR_HINDI_RENDER_SCALE);
  canvas.height = Math.ceil(heightPx * RR_HINDI_RENDER_SCALE);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not render Hindi text for the receipt PDF.');
  context.scale(RR_HINDI_RENDER_SCALE, RR_HINDI_RENDER_SCALE);
  context.font = font;
  context.textBaseline = 'alphabetic';
  context.fillStyle = color || '#202020';
  lines.forEach((value, index) => context.fillText(value, paddingPx, paddingPx + ascent + lineHeightPx * index));
  return {
    data: canvas.toDataURL('image/png'),
    widthPt: canvas.width / RR_HINDI_RENDER_SCALE * 0.75,
    heightPt: canvas.height / RR_HINDI_RENDER_SCALE * 0.75,
    baselinePt: (paddingPx + ascent) * 0.75
  };
}

function rrHindiCell(text, maxWidthPt, bold, color) {
  return {
    content: text,
    styles: { font: 'RR', fontSize: 10 },
    rrHindiCanvas: rrHindiImage(text, 10, !!bold, maxWidthPt, color)
  };
}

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
    doc.setFont('RR', 'bold'); doc.setFontSize(9);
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

window.rrBuildMonthlyReceivedPdf = function (d) {
  const { jsPDF } = window.jspdf;
  const fmt = n => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN') + (n < 0 ? ' Cr' : '');
  const month = MONFULL[d.month], period = month + ' ' + d.year;
  const note = 'Current month is the billed amount; last month due is the balance carried into this month. A small VACANT label before the billed amount indicates that the flat is vacant in the current month.';
  const body = d.rows.map(row => [
    String(row.flat), row.owner || '—', fmt(row.lastMonthDue),
    fmt(row.billed),
    fmt(row.received), fmt(row.totalDue)
  ]);
  const foot = [[
    { content: 'Total · ' + d.rows.length + ' flats', colSpan: 2, styles: { halign: 'left' } },
    fmt(d.totals.lastMonthDue), fmt(d.totals.billed), fmt(d.totals.received), fmt(d.totals.totalDue)
  ]];
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  addRrFonts(doc);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 20;
  addBrandHeader(doc, M, 12, 'Monthly Maintenance Report');
  doc.setFont('RR', 'bold'); doc.setFontSize(10);
  doc.text(period, M, 76);
  doc.setFont('RR', 'normal'); doc.setFontSize(8);
  doc.text('Report generated ' + d.generatedAt + ' IST', M, 89);
  const noteLines = doc.splitTextToSize(note, W - M * 2);
  doc.text(noteLines, M, 102);
  doc.autoTable({
    startY: 102 + noteLines.length * 9 + 8, margin: { left: M, right: M, bottom: 24 },
    rowPageBreak: 'avoid',
    head: [['Flat', 'Owner name', 'Last month due', 'Current month', 'Received this month', 'Total due']],
    body, foot,
    styles: { font: 'RR', fontSize: 9, cellPadding: 2, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [15, 76, 74], textColor: 255, fontStyle: 'bold', fontSize: 8 },
    footStyles: { fillColor: [238, 243, 242], textColor: 20, fontStyle: 'bold' },
    didParseCell(data) {
      if (data.section === 'head' && data.column.index >= 2) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body' && d.rows[data.row.index].totalDue > 5000) {
        data.cell.styles.fillColor = [255, 242, 168];
      }
      if ((data.section === 'body' || data.section === 'foot') && data.column.index === 3) {
        data.cell.text = [];
      }
    },
    didDrawCell(data) {
      if (data.column.index !== 3 || (data.section !== 'body' && data.section !== 'foot')) return;
      const footer = data.section === 'foot';
      const amount = footer ? d.totals.billed : d.rows[data.row.index].billed;
      doc.setFont('RR', footer ? 'bold' : 'normal'); doc.setFontSize(9);
      doc.setTextColor(footer ? 20 : 0, footer ? 20 : 0, footer ? 20 : 0);
      const amountRight = data.cell.x + data.cell.width - 2;
      const baseline = data.cell.y + data.cell.height / 2 + 3;
      const amountText = fmt(amount);
      doc.text(amountText, amountRight, baseline, { align: 'right' });
      if (!footer && d.rows[data.row.index].vacancy === 'Vacant') {
        doc.setFont('RR', 'bold'); doc.setFontSize(6.5); doc.setTextColor(85, 85, 85);
        doc.text('VACANT -', amountRight - doc.getTextWidth(amountText) - 3, baseline - 1, { align: 'right' });
      }
      doc.setTextColor(20, 20, 20);
    },
    columnStyles: {
      0: { cellWidth: 50, halign: 'left' },
      1: { cellWidth: 95, halign: 'left' },
      2: { cellWidth: 90, halign: 'right' },
      3: { cellWidth: 90, halign: 'right' },
      4: { cellWidth: 105, halign: 'right' },
      5: { cellWidth: 114, halign: 'right' }
    }
  });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFont('RR', 'normal'); doc.setFontSize(8);
    doc.text('Rituraj Regency · ' + period + ' · Page ' + i + ' of ' + pages, W / 2, H - 12, { align: 'center' });
  }
  const fname = 'Monthly-Maintenance-Report_' + month + '-' + d.year + '.pdf';
  const file = new File([doc.output('blob')], fname, { type: 'application/pdf' });
  const vacantCount = d.rows.filter(row => row.vacancy === 'Vacant').length;
  const text = 'Rituraj Regency maintenance report for ' + period + '. Current month received: ' + fmt(d.totals.received) + '. Total due: ' + fmt(d.totals.totalDue) + '. Vacant flats: ' + vacantCount + '.';
  return { doc, file, fname, text };
};

window.rrBuildReceiptPdf = async function (r) {
  await loadRrHindiCanvasFonts();
  const { jsPDF } = window.jspdf;
  const fmt = n => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
  const hasDue = r.due !== undefined && r.due !== null;
  const due = hasDue ? Number(r.due) : 0;
  if (hasDue && !Number.isFinite(due)) throw new Error('Invalid pending balance for receipt.');
  const dueLabelEn = due < 0 ? (r.dueIsCurrent ? 'Current advance' : 'Advance') : (r.dueIsCurrent ? 'Current pending amount' : 'Pending amount');
  const dueLabelHi = due < 0 ? (r.dueIsCurrent ? 'वर्तमान अग्रिम' : 'अग्रिम') : (r.dueIsCurrent ? 'वर्तमान बकाया राशि' : 'बकाया राशि');
  const modes = { Cash: ['Cash', 'नकद'], UPI: ['UPI', 'यूपीआई'], Cheque: ['Cheque', 'चेक'], Other: ['Other', 'अन्य'] };
  const mode = modes[r.mode] || modes.Other;
  const enMonths = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const hiMonths = ['जनवरी','फ़रवरी','मार्च','अप्रैल','मई','जून','जुलाई','अगस्त','सितंबर','अक्टूबर','नवंबर','दिसंबर'];
  const monthEn = enMonths[r.month], monthHi = hiMonths[r.month];
  const toHindiDate = value => {
    const parts = String(value).match(/^(\d{2})-([A-Za-z]{3})-(\d{2})$/);
    const idx = parts && enMonths.findIndex(m => m.slice(0, 3).toLowerCase() === parts[2].toLowerCase());
    return parts && idx >= 0 ? parts[1] + '-' + hiMonths[idx] + '-' + parts[3] : null;
  };
  const dateTxtHi = toHindiDate(r.dateTxt);
  if (!dateTxtHi) throw new Error('Unsupported payment date format for Hindi receipt.');
  const receiptDateTxt = r.receiptDate ? String(r.receiptDate).trim() : '';
  const receiptDateHi = receiptDateTxt ? toHindiDate(receiptDateTxt) : null;
  if (receiptDateTxt && !receiptDateHi) throw new Error('Unsupported receipt date format for Hindi receipt.');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  addRrFonts(doc);
  const M = 48, W = doc.internal.pageSize.getWidth();
  const tableWidth = W - M * 2, labelWidth = tableWidth * 0.3, languageWidth = (tableWidth - labelWidth) / 2;
  addBrandHeader(doc, M, 24, 'Payment Receipt');
  const receiptTitleHi = rrHindiImage('भुगतान रसीद', 9, true, null, '#202020');
  doc.addImage(receiptTitleHi.data, 'PNG', M + 62, 83 - receiptTitleHi.baselinePt, receiptTitleHi.widthPt, receiptTitleHi.heightPt);
  let y = 100;
  doc.setDrawColor(15, 76, 74); doc.setLineWidth(1); doc.line(M, y, W - M, y);
  y += 20;
  const body = [
    [{ content: 'Flat No.', styles: { fontStyle: 'bold' } }, { content: String(r.flat), colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
    [{ content: 'Receipt No.', styles: { fontStyle: 'bold' } }, { content: String(r.receipt), colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } }],
    ...(receiptDateTxt ? [['Receipt date', receiptDateTxt, rrHindiCell('रसीद दिनांक: ' + receiptDateHi, languageWidth - 16)]] : []),
    ['Month', monthEn + ' ' + r.year, rrHindiCell('माह: ' + monthHi + ' ' + r.year, languageWidth - 16)],
    ['Amount received', fmt(r.paid) + ' via ' + mode[0] + ' on ' + r.dateTxt,
      rrHindiCell('प्राप्त राशि: ' + dateTxtHi + ' को ' + mode[1] + ' से ' + fmt(r.paid), languageWidth - 16)],
    ...(r.note ? [['Note', String(r.note), rrHindiCell('टिप्पणी: ' + String(r.note), languageWidth - 16)]] : []),
    ...(r.prev > 0 ? [['Total received', fmt(r.total), rrHindiCell('इस माह कुल प्राप्त राशि: ' + fmt(r.total), languageWidth - 16)]] : []),
    ...(hasDue ? [[dueLabelEn, fmt(due), rrHindiCell(dueLabelHi + ': ' + fmt(due), languageWidth - 16)]] : [])
  ];
  doc.autoTable({
    startY: y, margin: { left: M, right: M, bottom: 40 },
    head: [['Particular', 'English', rrHindiCell('हिन्दी', languageWidth - 16, true, '#ffffff')]],
    body,
    styles: { font: 'RR', fontSize: 10, cellPadding: 8, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [15, 76, 74], textColor: 255, fontStyle: 'bold' },
    didParseCell(data) {
      const image = data.cell.raw && data.cell.raw.rrHindiCanvas;
      if (!image) return;
      data.cell.text = [];
      data.cell.styles.minCellHeight = image.heightPt + 16;
    },
    didDrawCell(data) {
      const image = data.cell.raw && data.cell.raw.rrHindiCanvas;
      if (!image) return;
      doc.addImage(image.data, 'PNG', data.cell.x + 8, data.cell.y + (data.cell.height - image.heightPt) / 2, image.widthPt, image.heightPt);
    },
    columnStyles: { 0: { cellWidth: labelWidth, fontStyle: 'bold' }, 1: { cellWidth: languageWidth }, 2: { cellWidth: languageWidth } }
  });
  y = doc.lastAutoTable.finalY + 24;
  doc.setFont('RR', 'normal'); doc.setFontSize(10);
  const thanksEn = 'Thank you |';
  doc.text(thanksEn, M, y);
  const thanksHi = rrHindiImage('धन्यवाद', 10, false, null, '#202020');
  doc.addImage(thanksHi.data, 'PNG', M + doc.getTextWidth(thanksEn) + 4, y - thanksHi.baselinePt, thanksHi.widthPt, thanksHi.heightPt);
  const safeReceipt = String(r.receipt).replace(/[^\w-]/g, '-');
  const fname = 'Receipt-' + String(r.flat).replace(/[^\w-]/g, '-') + '-' + safeReceipt + '.pdf';
  const file = new File([doc.output('blob')], fname, { type: 'application/pdf' });
  const text = 'Rituraj Regency payment receipt for Flat ' + r.flat + ', receipt ' + r.receipt + '.';
  return { doc, file, fname, text };
};

window.rrShareReceiptPdf = async function (r) {
  const { file, text } = await window.rrBuildReceiptPdf(r);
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

window.rrShareMonthlyReceivedPdf = async function (d) {
  const { doc, file, fname, text } = window.rrBuildMonthlyReceivedPdf(d);
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Maintenance report – ' + MONFULL[d.month] + ' ' + d.year, text });
      return 'shared';
    } catch (e) {
      if (!e || e.name !== 'NotAllowedError') throw e;
    }
  }
  doc.save(fname);
  window.open('https://wa.me/?text=' + encodeURIComponent(text + ' (The PDF was saved on this device; please attach it.)'), '_blank');
  return 'saved';
};

window.rrBuildMonthlyExpensesPdf = function (d) {
  const { jsPDF } = window.jspdf;
  const fmt = n => '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN') + (n < 0 ? ' Cr' : '');
  const fmtDate = iso => {
    if (typeof formatExpenseDateShort === 'function') return formatExpenseDateShort(iso);
    const match = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return '';
    const monthIdx = Number(match[2]) - 1;
    return monthIdx >= 0 && monthIdx <= 11 ? match[3] + ':' + MONFULL[monthIdx].slice(0, 3) : '';
  };
  const isSpecial = n => typeof EXP_SPECIAL !== 'undefined' && Array.isArray(EXP_SPECIAL) && EXP_SPECIAL.some(w => String(n ?? '').toLowerCase().includes(w));
  const month = MONFULL[d.month], period = month + ' ' + d.year;
  const printedAt = d.printedAt || new Date().toLocaleDateString('en-IN');
  const items = d.items || [];
  const total = items.reduce((s, x) => s + x.amt, 0);
  const body = items.map(x => [
    String(x.name ?? '') + (isSpecial(x.name) ? ' (special)' : ''),
    String(x.comment ?? ''),
    fmtDate(x.date),
    fmt(x.amt)
  ]);
  const foot = [['Month total', '', '', fmt(total)]];
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  addRrFonts(doc);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 20;
  addBrandHeader(doc, M, 12, 'Monthly Expenses Statement');
  doc.setFont('RR', 'bold'); doc.setFontSize(10);
  doc.text(period, M, 76);
  doc.setFont('RR', 'normal'); doc.setFontSize(8);
  doc.text('Printed ' + printedAt, M, 89);
  doc.autoTable({
    startY: 100, margin: { left: M, right: M, bottom: 32 },
    rowPageBreak: 'avoid',
    head: [['Category', 'Note', 'Date', 'Amount']],
    body, foot,
    styles: { font: 'RR', fontSize: 9, cellPadding: 4, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [15, 76, 74], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
    footStyles: { fillColor: [238, 243, 242], textColor: 20, fontStyle: 'bold' },
    didParseCell(data) {
      if ((data.section === 'head' || data.section === 'foot') && data.column.index === 3) {
        data.cell.styles.halign = 'right';
      }
    },
    columnStyles: {
      0: { cellWidth: 165, halign: 'left' },
      1: { cellWidth: 240, halign: 'left' },
      2: { cellWidth: 55, halign: 'left' },
      3: { cellWidth: 95, halign: 'right' }
    }
  });
  let y = doc.lastAutoTable.finalY + 14;
  if (d.sheetTotal !== null && d.sheetTotal !== undefined && Math.abs(d.sheetTotal - total) > 0.5) {
    const warnLines = doc.splitTextToSize('Warning: Sheet total is ' + fmt(d.sheetTotal) + '; items sum to ' + fmt(total) + '.', W - M * 2);
    if (y + warnLines.length * 10 > H - 28) { doc.addPage(); y = M; }
    doc.setFont('RR', 'bold'); doc.setFontSize(8.5); doc.setTextColor(160, 40, 20);
    doc.text(warnLines, M, y);
    doc.setTextColor(20, 20, 20);
    y += warnLines.length * 10 + 6;
  }
  const legendLines = doc.splitTextToSize('Cr = credit (money back, reduces the total). "special" marks one-off items that are still included in the totals.', W - M * 2);
  if (y + legendLines.length * 10 > H - 24) { doc.addPage(); y = M; }
  doc.setFont('RR', 'normal'); doc.setFontSize(8); doc.setTextColor(85, 85, 85);
  doc.text(legendLines, M, y);
  doc.setTextColor(20, 20, 20);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFont('RR', 'normal'); doc.setFontSize(8);
    doc.text('Rituraj Regency · ' + period + ' · Page ' + i + ' of ' + pages, W / 2, H - 12, { align: 'center' });
  }
  const fname = 'Monthly-Expenses_' + month + '-' + d.year + '.pdf';
  const file = new File([doc.output('blob')], fname, { type: 'application/pdf' });
  const text = 'Rituraj Regency expenses for ' + period + '. Total: ' + fmt(total) + '.';
  return { doc, file, fname, text };
};

window.rrShareMonthlyExpensesPdf = async function (d) {
  const { doc, file, fname, text } = window.rrBuildMonthlyExpensesPdf(d);
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Expenses – ' + MONFULL[d.month] + ' ' + d.year, text });
      return 'shared';
    } catch (e) {
      if (!e || e.name !== 'NotAllowedError') throw e;
    }
  }
  doc.save(fname);
  window.open('https://wa.me/?text=' + encodeURIComponent(text + ' (The PDF was saved on this device; please attach it.)'), '_blank');
  return 'saved';
};

window.rrBuildMonthlyBalancePdf = function (d) {
  const { jsPDF } = window.jspdf;
  const fmt = n => (n < 0 ? '-' : '') + '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN');
  const status = n => n > 0 ? 'Available with society' : n < 0 ? 'Advance due to members' : 'Balanced';
  const month = MONFULL[d.month], period = month + ' ' + d.year;
  const printedAt = d.printedAt || new Date().toLocaleDateString('en-IN');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  addRrFonts(doc);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 20;
  addBrandHeader(doc, M, 12, 'Monthly Society Balance');
  doc.setFont('RR', 'bold'); doc.setFontSize(10);
  doc.text(period, M, 76);
  doc.setFont('RR', 'normal'); doc.setFontSize(8);
  doc.text('Printed ' + printedAt, M, 89);
  const introLines = doc.splitTextToSize("Cash in hand is read directly from each maintenance sheet's Cash in Hand row. Received totals and recorded expenses are shown for context; they are not used to calculate this value.", W - M * 2);
  doc.text(introLines, M, 102);
  const statusText = status(d.cashInHand);
  doc.autoTable({
    startY: 102 + introLines.length * 10 + 8, margin: { left: M, right: M, bottom: 32 },
    rowPageBreak: 'avoid',
    head: [['Month', 'Received', 'Expenses', 'Cash in hand (sheet)']],
    body: [[period, fmt(d.received), fmt(d.expenses), fmt(d.cashInHand) + '\n' + statusText]],
    styles: { font: 'RR', fontSize: 9.5, cellPadding: 6, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [15, 76, 74], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
    didParseCell(data) {
      if (data.section === 'head' && data.column.index >= 1) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.textColor = d.cashInHand < 0 ? [179, 64, 42] : [31, 122, 77];
      }
    },
    columnStyles: {
      0: { cellWidth: 135, halign: 'left' },
      1: { cellWidth: 120, halign: 'right' },
      2: { cellWidth: 120, halign: 'right' },
      3: { cellWidth: 180, halign: 'right' }
    }
  });
  let y = doc.lastAutoTable.finalY + 14;
  const noteLines = doc.splitTextToSize('Positive values indicate funds available with the society; negative values indicate an advance due to members.', W - M * 2);
  if (y + noteLines.length * 10 > H - 24) { doc.addPage(); y = M; }
  doc.setFont('RR', 'normal'); doc.setFontSize(8); doc.setTextColor(85, 85, 85);
  doc.text(noteLines, M, y);
  doc.setTextColor(20, 20, 20);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFont('RR', 'normal'); doc.setFontSize(8);
    doc.text('Rituraj Regency · ' + period + ' · Page ' + i + ' of ' + pages, W / 2, H - 12, { align: 'center' });
  }
  const fname = 'Monthly-Balance_' + month + '-' + d.year + '.pdf';
  const file = new File([doc.output('blob')], fname, { type: 'application/pdf' });
  const text = 'Rituraj Regency monthly balance for ' + period + '. Cash in hand: ' + fmt(d.cashInHand) + ' (' + statusText + ').';
  return { doc, file, fname, text };
};

window.rrShareMonthlyBalancePdf = async function (d) {
  const { doc, file, fname, text } = window.rrBuildMonthlyBalancePdf(d);
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Monthly Balance – ' + MONFULL[d.month] + ' ' + d.year, text });
      return 'shared';
    } catch (e) {
      if (!e || e.name !== 'NotAllowedError') throw e;
    }
  }
  doc.save(fname);
  window.open('https://wa.me/?text=' + encodeURIComponent(text + ' (The PDF was saved on this device; please attach it.)'), '_blank');
  return 'saved';
};
