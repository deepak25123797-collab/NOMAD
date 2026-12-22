import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from '../../lib/api';
import type { Wallet } from '../../lib/readQr';
import { QRCodeSVG } from 'qrcode.react';
import { useCatalog } from '../../store';
import PhotoPicker from './PhotoPicker';

type Settings = Record<string, string | null | undefined>;
type Field = { name: string; label: string; long?: boolean; hint?: string };

/** To make another piece of text editable, add it here, in server/catalog.ts and in src/sanity/settings.ts. */
const GROUPS: Array<{ title: string; photo?: { id: string; url: string; label: string }; fields: Field[] }> = [
  {
    title: 'Front page',
    photo: { id: 'homeHeroImageId', url: 'homeHeroImageUrl', label: 'front page photo' },
    fields: [
      { name: 'homeHeroImageAlt', label: 'What the photo shows', hint: 'Read out to people who cannot see it.' },
      { name: 'announcement', label: 'Line at the very top' },
      { name: 'homeHeroTitle', label: 'Headline' },
      { name: 'homeHeroEyebrow', label: 'Small line under the headline' },
      { name: 'homeHeroCta', label: 'Button text' },
      { name: 'homeArrivalsTitle', label: 'Heading over the new items' }
    ]
  },
  {
    title: 'Our story',
    photo: { id: 'lookbookImageId', url: 'lookbookImageUrl', label: 'story photo' },
    fields: [
      { name: 'lookbookTitle', label: 'Heading on the front page' },
      { name: 'storyHeading', label: 'Heading on the story page' },
      { name: 'storyBody', label: 'Story', long: true }
    ]
  },
  {
    title: 'Contact',
    fields: [
      { name: 'contactPhone', label: 'Phone' },
      { name: 'whatsappNumber', label: 'WhatsApp number', hint: 'Adds an “Ask on WhatsApp” link to every item.' },
      { name: 'contactEmail', label: 'Email' },
      { name: 'instagramUrl', label: 'Instagram link' },
      { name: 'facebookUrl', label: 'Facebook link' },
      { name: 'tiktokUrl', label: 'TikTok link' },
      { name: 'contactTitle', label: 'Heading on the contact page' },
      { name: 'contactBody', label: 'Text on the contact page', long: true }
    ]
  },
  {
    title: 'Online payment',
    fields: [
      { name: 'esewaNumber', label: 'eSewa number', hint: 'Leave empty to hide eSewa at checkout.' },
      { name: 'khaltiNumber', label: 'Khalti number', hint: 'Leave empty to hide Khalti at checkout.' },
      { name: 'walletName', label: 'Name on the wallet account', hint: 'Exactly as eSewa and Khalti show it, so customers know they are paying the right person.' }
    ]
  },
  { title: 'Returns', fields: [{ name: 'returnsPolicy', label: 'Returns and exchanges', long: true, hint: 'Shown on the delivery page. Leave empty to hide it.' }] }
];

/** Takes the owner's own QR from a screenshot. Only the text inside it is kept, not the picture. */
function QrPicker({ wallet, code, onChange }: { wallet: Wallet; code: string; onChange: (found: { code: string; number?: string; name?: string }) => void }) {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const read = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setProblem('');
    try {
      const { readWalletQr } = await import('../../lib/readQr');
      onChange(await readWalletQr(file, wallet));
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="qr-picker">
      {code ? <QRCodeSVG value={code} size={120} level="M" marginSize={3} title={`Your ${wallet} QR code`} /> : <span className="qr-missing">No QR yet</span>}
      <div>
        <strong>{wallet} QR code</strong>
        <p className="muted">{code
          ? 'Customers see this code. Scan it once with the app to check it.'
          : `Customers only see your number now. Open your own QR in the ${wallet} app, take a screenshot and add it here.`}</p>
        <label className="text-button"><input type="file" accept="image/*" disabled={busy} onChange={(event) => { void read(event.target.files?.[0]); event.target.value = ''; }} />{busy ? 'Reading…' : code ? `Change ${wallet} QR` : `Add ${wallet} QR`}</label>
        {code && <button type="button" className="text-button" onClick={() => onChange({ code: '' })}>Remove</button>}
        {problem && <p className="error" role="alert">{problem}</p>}
      </div>
    </div>
  );
}

function AdminWebsite() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [message, setMessage] = useState({ text: '', isError: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ settings: Settings }>('GET', '/admin/settings')
      .then((result) => setSettings(result.settings))
      .catch((error: unknown) => setMessage({ text: errorMessage(error), isError: true }));
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setBusy(true);
    setMessage({ text: '', isError: false });
    try {
      const names = GROUPS.flatMap(({ fields }) => fields.map(({ name }) => name));
      await api('PUT', '/admin/settings', {
        ...Object.fromEntries(names.map((name) => [name, settings[name] ?? ''])),
        esewaCode: settings.esewaCode ?? '', khaltiCode: settings.khaltiCode ?? '',
        homeHeroImageId: settings.homeHeroImageId ?? null,
        lookbookImageId: settings.lookbookImageId ?? null
      });
      setMessage({ text: 'Saved. The shop shows it within a minute.', isError: false });
      void useCatalog.getState().load();
    } catch (error) {
      setMessage({ text: errorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="admin-title"><h1>Website</h1></div>
      {settings && <form className="website" onSubmit={(event) => void save(event)}>
        {GROUPS.map(({ title, photo, fields }) => (
          <fieldset key={title}>
            <legend>{title}</legend>
            {photo && <PhotoPicker
              label={photo.label}
              value={{ imageId: settings[photo.id] ?? null, image: settings[photo.url] ?? null }}
              onChange={({ imageId, image }) => setSettings({ ...settings, [photo.id]: imageId, [photo.url]: image })}
            />}
            {title === 'Online payment' && ([['eSewa', 'esewa'], ['Khalti', 'khalti']] as const).map(([wallet, key]) => <QrPicker
              key={wallet} wallet={wallet} code={settings[`${key}Code`] ?? ''}
              onChange={({ code, number, name }) => setSettings({
                ...settings, [`${key}Code`]: code,
                ...(number ? { [`${key}Number`]: number } : {}), ...(name ? { walletName: settings.walletName || name } : {})
              })}
            />)}
            {fields.map(({ name, label, long, hint }) => {
              const shared = { value: settings[name] ?? '', onChange: (event: { target: { value: string } }) => setSettings({ ...settings, [name]: event.target.value }) };
              return <label className="field" key={name}><span>{label}</span>{long ? <textarea rows={5} {...shared} /> : <input {...shared} />}{hint && <small>{hint}</small>}</label>;
            })}
          </fieldset>
        ))}
        <div className="editor-actions"><button type="submit" className="button button-red" disabled={busy}>{busy ? 'Saving…' : 'Save website'}</button></div>
      </form>}
      {message.text && <p className={message.isError ? 'error' : 'success'} role="status">{message.text}</p>}
    </>
  );
}

export default AdminWebsite;
