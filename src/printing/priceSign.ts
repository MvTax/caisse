/**
 * Fiche prix « Donuts 3,95€ » pour l'imprimante ticket, validée en boutique le 12/12/2026.
 *
 * Deux tickets à coller l'un au-dessus de l'autre, imprimés en long (texte tourné d'un
 * quart de tour) pour profiter de la longueur du papier :
 *  - ticket 1 : dessin de donut + « Donuts » ;
 *  - ticket 2 : « 3,95€ ».
 * Chaque ticket est une image noir et blanc à la largeur imprimable (576 points en 80 mm,
 * 8 points par mm), de même longueur pour un collage net.
 */
import { SIGN_FONT_WOFF2_BASE64 } from './priceSignFont';

export const PRICE_SIGN = { name: 'Donuts', price: '3,95€' } as const;

/** Dessin de donut pensé pour le noir et blanc : glaçage noir, vermicelles blancs. */
export const DONUT_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"> <circle cx="100" cy="104" r="90" fill="#fff" stroke="#000" stroke-width="8"/> <path d="M 162 150 A 80 80 0 0 1 60 175" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/> <path fill="#000" d="M 100 14 C 146 14 184 48 182 92 C 181 106 176 112 170 118 C 164 124 166 136 158 140 C 150 144 146 134 140 140 C 132 148 136 160 124 162 C 112 164 112 152 100 154 C 86 156 86 168 72 164 C 60 160 64 148 54 146 C 42 144 38 154 30 144 C 22 134 30 126 24 118 C 18 108 16 100 18 90 C 22 46 58 14 100 14 Z"/> <circle cx="100" cy="92" r="25" fill="#fff" stroke="#000" stroke-width="8"/> <g fill="#fff"> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(70 40) rotate(-35)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(104 34) rotate(80)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(140 46) rotate(20)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(48 70) rotate(60)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(160 78) rotate(-50)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(42 104) rotate(-15)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(158 112) rotate(35)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(66 128) rotate(75)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(132 130) rotate(-70)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(98 138) rotate(10)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(76 66) rotate(-80)"/> <rect x="-3.5" y="-11" width="7" height="22" rx="3.5" transform="translate(128 66) rotate(45)"/> </g> </svg>';

export interface Raster {
  width: number;
  height: number;
  /** Octets par ligne de points (8 points par octet, bit de poids fort à gauche). */
  bytesPerRow: number;
  /** 1 = point noir. */
  data: Uint8Array;
}

const FALLBACK_FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
let fontFamily: Promise<string> | null = null;

function loadFont(): Promise<string> {
  fontFamily ??= (async () => {
    try {
      const face = new FontFace(
        'MaPriceSign',
        `url(data:font/woff2;base64,${SIGN_FONT_WOFF2_BASE64})`,
        {
          weight: '900',
        },
      );
      await face.load();
      document.fonts.add(face);
      return `MaPriceSign, ${FALLBACK_FONT}`;
    } catch {
      return FALLBACK_FONT;
    }
  })();
  return fontFamily;
}

async function loadDonut(): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = `data:image/svg+xml;base64,${btoa(DONUT_SVG)}`;
  await img.decode();
  return img;
}

/** Image noir et blanc pur (seuil à 50 %), sur fond blanc. */
function sheet(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(width);
  c.height = Math.round(height);
  const g = c.getContext('2d');
  if (!g) throw new Error('Dessin impossible sur cet appareil');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#000';
  g.textBaseline = 'alphabetic';
  draw(g);
  return c;
}

/** Quart de tour anti-horaire : on tourne le ticket vers la droite pour lire. */
function rotateForPrint(c: HTMLCanvasElement): HTMLCanvasElement {
  return sheet(c.height, c.width, (g) => {
    g.translate(0, c.width);
    g.rotate(-Math.PI / 2);
    g.drawImage(c, 0, 0);
  });
}

export function toRaster(c: HTMLCanvasElement): Raster {
  const g = c.getContext('2d');
  if (!g) throw new Error('Dessin impossible sur cet appareil');
  const { width, height } = c;
  const bytesPerRow = Math.ceil(width / 8);
  const px = g.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(bytesPerRow * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const lum = (px[i] ?? 255) * 0.3 + (px[i + 1] ?? 255) * 0.59 + (px[i + 2] ?? 255) * 0.11;
      const k = y * bytesPerRow + (x >> 3);
      if (lum < 128) data[k] = (data[k] ?? 0) | (0x80 >> (x & 7));
    }
  }
  return { width, height, bytesPerRow, data };
}

/** Les deux tickets de la fiche prix, prêts à imprimer (dans le sens de sortie du papier). */
export async function renderPriceSign(
  dots = 576,
  sign: { name: string; price: string } = PRICE_SIGN,
): Promise<Raster[]> {
  const [family, donut] = await Promise.all([loadFont(), loadDonut()]);
  const H = dots;
  const nPx = Math.round(H * 0.62);
  const pPx = Math.round(H * 0.98);
  const dSize = Math.round(H * 0.84);
  const gap = Math.round(H * 0.08);
  const m = Math.round(H * 0.08);
  const meas = sheet(1, 1, () => {}).getContext('2d');
  const width = (t: string, px: number) => {
    if (!meas) return t.length * px * 0.6;
    meas.font = `900 ${px}px ${family}`;
    return meas.measureText(t).width;
  };
  const w1 = dSize + gap + width(sign.name, nPx);
  const w2 = width(sign.price, pPx);
  const L = Math.max(w1, w2, H) + 2 * m;

  const t1 = sheet(L, H, (g) => {
    const x = (L - w1) / 2;
    g.drawImage(donut, x, Math.round((H - dSize) / 2), dSize, dSize);
    g.font = `900 ${nPx}px ${family}`;
    g.fillText(sign.name, x + dSize + gap, Math.round(H * 0.5 + nPx * 0.355));
  });
  const t2 = sheet(L, H, (g) => {
    g.font = `900 ${pPx}px ${family}`;
    g.fillText(sign.price, (L - w2) / 2, Math.round(H * 0.82));
  });
  return [t1, t2].map((c) => toRaster(rotateForPrint(c)));
}
