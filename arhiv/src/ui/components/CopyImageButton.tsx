import { useState } from 'react';
import { Button } from './Button';
import { showToast } from './Toaster';

/** Copy the original attachment's pixels to the clipboard as a PNG. */
export function CopyImageButton({ assetUrl }: { assetUrl: string }) {
  const [copying, setCopying] = useState(false);

  async function copyImage() {
    setCopying(true);
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        throw new Error('Image clipboard is unavailable');
      }
      // Start the write during the click; fetching and encoding can finish afterward.
      const png = loadImagePng(assetUrl);
      await Promise.all([
        png,
        navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]),
      ]);
      showToast({ level: 'info', message: 'Image copied' });
    } catch {
      showToast({
        level: 'warn',
        message: 'Could not copy image. Try downloading the file instead.',
      });
    } finally {
      setCopying(false);
    }
  }

  return (
    <Button
      variant="text"
      leadingIcon="clipboard"
      busy={copying}
      keepLabelWhileBusy
      onClick={() => void copyImage()}
      className="whitespace-nowrap"
    >
      Copy image
    </Button>
  );
}

async function loadImagePng(assetUrl: string): Promise<Blob> {
  const response = await fetch(assetUrl);
  if (!response.ok) {
    throw new Error(`Image request failed (${response.status})`);
  }
  const blob = await response.blob();
  if (blob.type === 'image/png') {
    return blob;
  }

  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not create an image canvas');
    }
    context.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((png) => {
        if (png) {
          resolve(png);
        } else {
          reject(new Error('Could not encode the image as PNG'));
        }
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
