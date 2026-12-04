/**
 * @file exportAcceptancePdf.js
 * @description Block-paginated A4 PDF exporter avoiding mid-line page cuts.
 */

import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_X_MM = 12;
const MARGIN_TOP_MM = 12;
const MARGIN_BOTTOM_MM = 14;
const BLOCK_GAP_MM = 3.5;

/**
 * Render each [data-pdf-block] inside rootEl into A4 pages cleanly without slicing lines across page breaks.
 */
export async function exportAcceptancePdfFromBlocks(rootEl, fileName, { footerTitle = 'IKY-GPS | Phieu nghiem thu lap dat', lang = 'vi' } = {}) {
    if (!rootEl) return;
    if (document?.fonts?.ready) {
        await document.fonts.ready;
    }

    const blocks = Array.from(rootEl.querySelectorAll('[data-pdf-block="true"]'));
    const targets = blocks.length > 0 ? blocks : [rootEl];

    const pdf = new jsPDF('p', 'mm', 'a4');
    const contentWidthMm = A4_WIDTH_MM - MARGIN_X_MM * 2;
    const maxBottomMm = A4_HEIGHT_MM - MARGIN_BOTTOM_MM;
    let cursorY = MARGIN_TOP_MM;

    for (let i = 0; i < targets.length; i += 1) {
        const blockEl = targets[i];
        const canvas = await html2canvas(blockEl, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff',
            width: blockEl.offsetWidth || 794,
            windowWidth: blockEl.offsetWidth || 794,
        });

        const imgWidthMm = contentWidthMm;
        const imgHeightMm = (canvas.height * imgWidthMm) / canvas.width;
        const imgData = canvas.toDataURL('image/png');

        if (cursorY > MARGIN_TOP_MM && cursorY + imgHeightMm > maxBottomMm) {
            pdf.addPage();
            cursorY = MARGIN_TOP_MM;
        }

        if (imgHeightMm <= maxBottomMm - MARGIN_TOP_MM) {
            pdf.addImage(imgData, 'PNG', MARGIN_X_MM, cursorY, imgWidthMm, imgHeightMm);
            cursorY += imgHeightMm + BLOCK_GAP_MM;
        } else {
            // Fallback slice only if a single oversized block exceeds 1 full A4 page
            const maxChunkMm = maxBottomMm - cursorY;
            let remainingMm = imgHeightMm;
            let sourceOffsetPx = 0;
            const pxPerMm = canvas.height / imgHeightMm;

            while (remainingMm > 0) {
                const availMm = remainingMm === imgHeightMm ? maxChunkMm : maxBottomMm - MARGIN_TOP_MM;
                const drawMm = Math.min(remainingMm, availMm);
                const sliceHeightPx = Math.round(drawMm * pxPerMm);

                const sliceCanvas = document.createElement('canvas');
                sliceCanvas.width = canvas.width;
                sliceCanvas.height = Math.max(1, sliceHeightPx);
                const ctx = sliceCanvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
                ctx.drawImage(canvas, 0, sourceOffsetPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);

                pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', MARGIN_X_MM, cursorY, imgWidthMm, drawMm);
                sourceOffsetPx += sliceHeightPx;
                remainingMm -= drawMm;
                if (remainingMm > 0) {
                    pdf.addPage();
                    cursorY = MARGIN_TOP_MM;
                } else {
                    cursorY += drawMm + BLOCK_GAP_MM;
                }
            }
        }
    }

    const totalPages = pdf.getNumberOfPages();
    const pageLabel = lang === 'en' ? 'Page' : 'Trang';
    for (let p = 1; p <= totalPages; p += 1) {
        pdf.setPage(p);
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.25);
        pdf.line(MARGIN_X_MM, A4_HEIGHT_MM - 10, A4_WIDTH_MM - MARGIN_X_MM, A4_HEIGHT_MM - 10);
        pdf.setFontSize(8.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text(footerTitle, MARGIN_X_MM, A4_HEIGHT_MM - 6);
        pdf.text(`${pageLabel} ${p}/${totalPages}`, A4_WIDTH_MM - MARGIN_X_MM, A4_HEIGHT_MM - 6, { align: 'right' });
    }

    pdf.save(fileName);
}
