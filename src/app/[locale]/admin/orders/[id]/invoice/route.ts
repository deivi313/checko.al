import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import { formatAlbanianDateTime, formatMoney } from '@/lib/format';
import { getOrderForAdmin } from '@/lib/services/admin';
import { requireAdmin } from '@/lib/auth/dal';

export const runtime = 'nodejs';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const BRAND = rgb(11 / 255, 74 / 255, 111 / 255);
const PALE_BLUE = rgb(234 / 255, 244 / 255, 251 / 255);
const LINE = rgb(197 / 255, 219 / 255, 234 / 255);
const INK = rgb(10 / 255, 47 / 255, 70 / 255);

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      line = word;
      continue;
    }
    let fragment = '';
    for (const character of word) {
      if (fragment && font.widthOfTextAtSize(fragment + character, size) > maxWidth) {
        lines.push(fragment);
        fragment = character;
      } else {
        fragment += character;
      }
    }
    line = fragment;
  }
  if (line) lines.push(line);
  return lines.length ? lines : ['—'];
}

function drawRight(page: PDFPage, text: string, right: number, y: number, font: PDFFont, size: number) {
  page.drawText(text, { x: right - font.widthOfTextAtSize(text, size), y, font, size, color: INK });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return new Response('Not found', { status: 404 });

  const order = await getOrderForAdmin(Number(id));
  if (!order) return new Response('Not found', { status: 404 });

  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const drawRule = (atY: number) => page.drawLine({
    start: { x: MARGIN, y: atY },
    end: { x: PAGE_WIDTH - MARGIN, y: atY },
    thickness: 0.8,
    color: LINE,
  });
  const drawTableHeader = () => {
    page.drawRectangle({ x: MARGIN, y: y - 22, width: PAGE_WIDTH - MARGIN * 2, height: 24, color: PALE_BLUE });
    page.drawText('Item', { x: MARGIN + 6, y: y - 14, font: bold, size: 9, color: BRAND });
    drawRight(page, 'Unit price', 378, y - 14, bold, 9);
    drawRight(page, 'Qty', 433, y - 14, bold, 9);
    drawRight(page, 'Line total', PAGE_WIDTH - MARGIN - 6, y - 14, bold, 9);
    y -= 32;
  };

  page.drawText('INVOICE', { x: MARGIN, y, font: bold, size: 22, color: BRAND });
  drawRight(page, `Order ${order.orderNumber}`, PAGE_WIDTH - MARGIN, y + 2, bold, 11);
  y -= 24;
  page.drawText(`Issued ${formatAlbanianDateTime(order.createdAt)}`, { x: MARGIN, y, font: regular, size: 10, color: INK });
  page.drawText(`Status: ${order.status.replace(/_/g, ' ')}`, { x: MARGIN, y: y - 16, font: regular, size: 10, color: INK });
  y -= 38;

  page.drawText('Buyer information', { x: MARGIN, y, font: bold, size: 11, color: BRAND });
  y -= 16;
  const buyerLines = [
    order.ship.fullName,
    order.user.email,
    order.ship.phone,
    `${order.ship.address}, ${order.ship.city}`,
  ];
  for (const line of buyerLines) {
    for (const wrapped of wrapText(line, regular, 10, PAGE_WIDTH - MARGIN * 2)) {
      page.drawText(wrapped, { x: MARGIN, y, font: regular, size: 10, color: INK });
      y -= 14;
    }
  }
  y -= 10;

  drawTableHeader();
  for (const item of order.items) {
    const titleLines = wrapText(item.title, regular, 9, 240);
    const rowHeight = Math.max(24, titleLines.length * 12 + 8);
    if (y - rowHeight < MARGIN + 48) {
      page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
      page.drawText(`INVOICE ${order.orderNumber} · CONTINUED`, { x: MARGIN, y, font: bold, size: 11, color: BRAND });
      y -= 28;
      drawTableHeader();
    }

    titleLines.forEach((line, index) => {
      page.drawText(line, { x: MARGIN + 6, y: y - 15 - index * 12, font: regular, size: 9, color: INK });
    });
    const valueY = y - Math.round(rowHeight / 2) - 3;
    drawRight(page, formatMoney(item.unitPriceCents, order.locale), 378, valueY, regular, 9);
    drawRight(page, String(item.quantity), 433, valueY, regular, 9);
    drawRight(page, formatMoney(item.lineTotalCents, order.locale), PAGE_WIDTH - MARGIN - 6, valueY, regular, 9);
    y -= rowHeight;
    drawRule(y);
  }

  if (y < MARGIN + 48) {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;
  }
  y -= 18;
  drawRight(page, `Subtotal: ${formatMoney(order.subtotalCents, order.locale)}`, PAGE_WIDTH - MARGIN - 6, y, bold, 11);
  y -= 18;
  drawRight(page, `Total: ${formatMoney(order.totalCents, order.locale)}`, PAGE_WIDTH - MARGIN - 6, y, bold, 11);

  const pdf = await document.save();
  const filename = `invoice-${order.orderNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
