import { useState } from 'react';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';

/** Prompt for a non-empty, trimmed name when creating or renaming a workspace. */
export function WorkspaceNameDialog({
  initialName,
  title,
  onCancel,
  onConfirm,
}: {
  initialName: string;
  title: string;
  onCancel: () => void;
  onConfirm: (name: string) => void;
}) {
  const [name, setName] = useState(initialName);
  return (
    <Dialog title={title} onHide={onCancel}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) {
            onConfirm(name.trim());
          }
        }}
      >
        <label className="flex flex-col gap-2">
          Workspace name
          <input
            data-dialog-autofocus
            className="rounded-sm border var-form-border-color px-3 py-2 focus-visible:custom-focus"
            value={name}
            onChange={(event) => {
              setName(event.currentTarget.value);
            }}
            required
          />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="simple" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={!name.trim()}>
            {initialName ? 'Rename' : 'Create'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
