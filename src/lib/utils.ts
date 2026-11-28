export function formatMmk(amount: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(amount));
}

export function resolveAssetUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  if (base !== '/' && trimmed.startsWith(base)) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${base}${trimmed.slice(1)}`;
  }
  return `${base}${trimmed}`;
}

export async function compressImageToDataUrl(file: File, maxSize = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        let targetMax = maxSize;
        let result = '';

        for (let attempt = 0; attempt < 4; attempt++) {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > height) {
            if (width > targetMax) {
              height = Math.round((height * targetMax) / width);
              width = targetMax;
            }
          } else if (height > targetMax) {
            width = Math.round((width * targetMax) / height);
            height = targetMax;
          }
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context unavailable'));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const qualities = [0.8, 0.65, 0.5, 0.38];
          for (const q of qualities) {
            result = canvas.toDataURL('image/jpeg', q);
            if (result.length <= 260000) {
              resolve(result);
              return;
            }
          }
          targetMax = Math.round(targetMax * 0.72);
        }

        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
