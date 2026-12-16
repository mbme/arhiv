import { isolateHistory } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { getPastedImage } from '../../../utils/clipboardImage';
import { createLink, createRefUrl } from '../../../utils/markup';
import type { RequestImageUpload } from '../../ImageUploadDialog';
import { showToast } from '../../Toaster';

/** Attach clipboard images to the draft and selection that received the paste. */
export function createImagePasteExtension(requestUpload: RequestImageUpload) {
  return EditorView.domEventHandlers({
    paste(event, view) {
      if (event.defaultPrevented || view.state.readOnly || !event.clipboardData) {
        return false;
      }
      const file = getPastedImage(event.clipboardData);
      if (!file) {
        return false;
      }

      const { doc, selection } = view.state;
      const { from, to } = selection.main;
      requestUpload({
        file,
        actionLabel: 'Attach and insert',
        onUploaded(id) {
          // The captured range belongs to this mounted editor and unchanged draft.
          if (!view.dom.isConnected || view.state.readOnly || view.state.doc !== doc) {
            showToast({ level: 'warn', message: 'Asset created, but not inserted.' });
            return;
          }

          const description = doc.sliceString(from, to, ' ').replace(/[\\[\]]/g, '\\$&');
          const insert = createLink(createRefUrl(id), description, true);
          view.dispatch({
            changes: { from, to, insert },
            selection: { anchor: from + insert.length },
            annotations: isolateHistory.of('full'),
            scrollIntoView: true,
          });
        },
      });
      return true;
    },
  });
}
