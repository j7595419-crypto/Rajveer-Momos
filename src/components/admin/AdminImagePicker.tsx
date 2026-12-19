import { ChangeEvent, useState } from 'react';
import { Upload } from 'lucide-react';
import { PRESET_FOOD_IMAGES, sanitizeImageUrl } from '../../data/restaurantData';
import { FoodImage } from '../FoodImage';

interface AdminImagePickerProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  adminToken: string;
  onError: (msg: string) => void;
  fallbackPreview?: string;
}

export async function uploadFilesToServer(
  files: FileList | File[],
  adminToken: string
): Promise<string[]> {
  const validFiles: File[] = [];
  for (const file of Array.from(files).slice(0, 10)) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      throw new Error(`Unsupported file type (${file.name}). Use PNG, JPEG, or WebP.`);
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error(`File "${file.name}" exceeds the 5 MB limit.`);
    }
    validFiles.push(file);
  }
  if (validFiles.length === 0) return [];

  const encoded = await Promise.all(
    validFiles.map(
      (file) =>
        new Promise<{ filename: string; dataBase64: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve({
              filename: file.name,
              dataBase64: typeof reader.result === 'string' ? reader.result : '',
            });
          reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
          reader.readAsDataURL(file);
        })
    )
  );

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'RajbirAdmin',
  };
  if (adminToken) headers.Authorization = `Bearer ${adminToken}`;

  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({ files: encoded }),
  });

  const data = (await res.json()) as { urls?: string[]; url?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Image upload failed.');
  }
  return data.urls || (data.url ? [data.url] : []);
}

export function AdminImagePicker({
  label,
  value,
  onChange,
  adminToken,
  onError,
  fallbackPreview = '',
}: AdminImagePickerProps) {
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    e.target.value = '';
    if (!files || files.length === 0) return;

    setUploading(true);
    onError('');
    try {
      const urls = await uploadFilesToServer(files, adminToken);
      if (urls[0]) onChange(urls[0]);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-neutral-700">{label}</label>
      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <div className="w-28 aspect-[4/3] rounded-xl overflow-hidden bg-[#141416] border border-neutral-200 shrink-0">
          <FoodImage
            src={sanitizeImageUrl(value, fallbackPreview)}
            alt={label}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 w-full space-y-2">
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 hover:border-[#DC2626] bg-[#FAF9F6] text-xs font-semibold text-neutral-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>

            <select
              value={PRESET_FOOD_IMAGES.some((p) => p.url === value) ? value : ''}
              onChange={(e) => {
                if (e.target.value) onChange(e.target.value);
              }}
              aria-label={`${label} preset`}
              className="px-2.5 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
            >
              <option value="">Choose Preset...</option>
              {PRESET_FOOD_IMAGES.map((p) => (
                <option key={p.url} value={p.url}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/uploads/... or https://..."
            className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs font-mono focus:outline-none focus:border-[#DC2626]"
          />
        </div>
      </div>
    </div>
  );
}
