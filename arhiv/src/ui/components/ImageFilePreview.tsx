import { useLayoutEffect, useState } from 'react';
import { cx, isImage } from '../utils/index';

type Props = {
  file: File;
  className?: string;
};
export function ImageFilePreview({ file, className }: Props) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useLayoutEffect(() => {
    if (!image || !isImage(file.type)) {
      return;
    }

    const url = URL.createObjectURL(file);

    image.src = url;

    return () => {
      image.src = '';
      URL.revokeObjectURL(url);
    };
  }, [image, file]);

  if (!isImage(file.type)) {
    return null;
  }

  // Keep XML-based images in an image element, where scripts cannot run.
  const canOpen = !file.type.endsWith('+xml');

  return (
    <img
      ref={setImage}
      className={cx(className, canOpen && 'cursor-pointer')}
      onClick={canOpen ? (e) => window.open(e.currentTarget.src, '_blank') : undefined}
    />
  );
}
