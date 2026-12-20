import jsQR from 'jsqr';

/** The text inside a QR code in a photo or phone screenshot, or null when no code can be read. */
export async function readQr(file: Blob): Promise<string | null> {
  const picture = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const draw = canvas.getContext('2d', { willReadFrequently: true });
  if (!draw) return null;
  // One size does not suit every picture: small codes need detail, large blurry ones read better reduced.
  for (const longest of [1600, 1000, 600, 2600]) {
    const scale = Math.min(longest / Math.max(picture.width, picture.height), 2);
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    draw.fillStyle = '#fff';
    draw.fillRect(0, 0, canvas.width, canvas.height);
    draw.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = draw.getImageData(0, 0, canvas.width, canvas.height);
    const found = jsQR(data, width, height);
    if (found?.data) return found.data;
  }
  return null;
}

export type Wallet = 'eSewa' | 'Khalti';

/** What a personal wallet code says about itself. Business codes (Fonepay and others) say nothing readable. */
export function walletDetails(code: string): { wallet?: Wallet; number?: string; name?: string } {
  try {
    const { eSewa_id, Khalti_ID, name } = JSON.parse(code) as Record<string, unknown>;
    const id = eSewa_id ?? Khalti_ID;
    if (!id) return {};
    return {
      wallet: eSewa_id ? 'eSewa' : 'Khalti',
      number: /^9\d{9}$/.test(String(id)) ? String(id) : undefined,
      name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : undefined
    };
  } catch {
    return {};
  }
}

/** Reads an uploaded QR for one wallet. Throws a message for the owner when it cannot be used. */
export async function readWalletQr(file: Blob, wallet: Wallet) {
  const code = await readQr(file).catch(() => null);
  if (!code) throw new Error('No QR code was found in that picture. Use a clear screenshot with the whole code in it.');
  if (code.length > 1000) throw new Error('That code is too long to be a payment QR.');
  const details = walletDetails(code);
  if (details.wallet && details.wallet !== wallet) throw new Error(`That is a ${details.wallet} code. Add your ${wallet} code here.`);
  return { code, ...details };
}
