import { useState } from 'react';
import Photo from '../../components/Photo';
import { api, errorMessage } from '../../lib/api';

export type PickedPhoto = { imageId: string | null; image: string | null };

function PhotoPicker({ label, value, onChange, canRemove = false }: {
  label: string;
  value: PickedPhoto;
  onChange: (photo: PickedPhoto) => void;
  canRemove?: boolean;
}) {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProblem('Use a JPG, PNG or WebP photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProblem('That photo is over 10 MB. Use a smaller one.');
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      const result = await api<{ imageId: string; url: string }>('POST', '/admin/images', file);
      onChange({ imageId: result.imageId, image: result.url });
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="photo-picker">
      <label>
        {value.image ? <Photo src={value.image} alt="" sizes="160px" /> : <span className="photo-missing" />}
        <span>{busy ? 'Uploading…' : value.image ? `Change ${label}` : `Add ${label}`}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
      </label>
      {canRemove && value.image && <button type="button" className="text-button" onClick={() => onChange({ imageId: null, image: null })}>Remove</button>}
      {problem && <p className="error" role="alert">{problem}</p>}
    </div>
  );
}

export default PhotoPicker;
