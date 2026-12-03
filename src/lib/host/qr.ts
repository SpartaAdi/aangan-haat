import "server-only";
import QRCode from "qrcode";

/**
 * Poster QR codes (S4b), made on the server so phones download no QR code library.
 * Error correction Q (~25 % of the code can be scuffed or folded and it still scans; Aditya asked for M
 * or higher), and a 4-module quiet zone (the white border scanners need). Dark ink on white only:
 * some scanner apps fail on light-on-dark or coloured codes.
 */
const OPTIONS = { errorCorrectionLevel: "Q", margin: 4, color: { dark: "#1E1A2Bff", light: "#ffffffff" } } as const;

export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { ...OPTIONS, type: "svg" });
}

/** 1200 px PNG: sharp when printed up to ~10 cm at 300 dpi. */
export async function qrPng(text: string): Promise<Buffer> {
  return QRCode.toBuffer(text, { ...OPTIONS, type: "png", width: 1200 });
}

/** The QR's modules as "0"/"1", row by row, for the phone to draw the PDF poster (no QR library on the phone). */
export function qrBits(text: string): { bits: string; size: number } {
  const m = QRCode.create(text, { errorCorrectionLevel: OPTIONS.errorCorrectionLevel }).modules;
  let bits = "";
  for (let i = 0; i < m.data.length; i++) bits += m.data[i] ? "1" : "0";
  return { bits, size: m.size };
}
