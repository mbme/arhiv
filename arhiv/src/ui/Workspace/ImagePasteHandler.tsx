import { useClipboardPasteHandler } from '../utils/hooks';
import { getPastedImage } from '../utils/clipboardImage';
import { useRequestImageUpload } from '../components/ImageUploadDialog';
import { useAppController } from '../controller';

const textInputTypes = new Set(['text', 'search', 'url', 'tel', 'email', 'password']);

function acceptsTextPaste(element: HTMLElement) {
  if (element.isContentEditable) {
    return true;
  }
  if (
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLInputElement && textInputTypes.has(element.type))
  ) {
    return !element.readOnly && !element.matches(':disabled');
  }
  return false;
}

/** Create standalone assets from image pastes not claimed by an editor. */
export function ImagePasteHandler() {
  const { workspace } = useAppController();
  const requestUpload = useRequestImageUpload();

  // TODO: handle drop events https://www.smashingmagazine.com/2018/01/drag-drop-file-uploader-vanilla-js/
  // TODO: upload multiple files
  useClipboardPasteHandler((data, event) => {
    if (
      !requestUpload ||
      event.defaultPrevented ||
      event
        .composedPath()
        .some(
          (node) =>
            node instanceof HTMLElement &&
            (acceptsTextPaste(node) || node.matches('[role="dialog"]')),
        )
    ) {
      return;
    }

    const file = getPastedImage(data);
    if (file) {
      event.preventDefault();
      const target = workspace.$active.value.controller;
      requestUpload({
        file,
        actionLabel: 'Create asset',
        confirmDismissDuringUpload: true,
        onUploaded(id) {
          target.openDocument(id);
        },
      });
    }
  });

  return null;
}
