# Explicit Conflict Resolution

Status: draft; direction agreed, not implemented.

Detect conflicts on refresh, but only prepare a merge when the owner chooses
**Resolve conflict…**. A merge preview is not a staged change and does not
block incoming revisions. Stage a resolution only after explicit confirmation.

## Why change it

In production, desktop Arhiv committed two conflict resolutions and Syncthing
reported the phone up to date. Android still showed both conflicts. Refresh
had staged automatic merge drafts locally, and Arhiv waits for the entire
local staging set to clear before importing incoming revisions. Android had
no way to discard individual saved drafts. Clearing app data let it rebuild
from the synced database, but also reset unrelated local state and settings.

One of the automatic merges also interleaved words from two sets of Markdown
bullets appended at the same spot. The result looked like ordinary editable
text, with no indication of which parts needed review.

The [merge spec](../specs/merge-conflicts.md) and
[owner workflow](../guides/user-workflows.md#5-reconcile-concurrent-changes)
describe current behavior. This proposal changes when a resolution is prepared
and staged, not what a commit means or how storage files are synchronized.

## Owner flow

1. **Detect.** Refresh records the competing committed snapshots without
   staging a merge. A conflicted document offers **Resolve conflict…**. If a
   newer committed revision supersedes every branch, a refresh can clear the
   conflict on a device with no staged drafts.
2. **Preview.** Use the same flow for two or more branches. When there is a
   unique common ancestor, compare every branch against it. Apply
   non-overlapping changes and take identical changes once.
   When there is no unique common ancestor, compare the versions directly;
   don't infer who changed what from a synthetic empty base.
3. **Review.** If the merge is clean, show the proposed result. For an overlap,
   show each distinct competing version of the affected field or text block,
   with **Use this version** on each choice and an **Edit result** action.
   Stack the versions on a phone and offer **Show original** when a common
   ancestor exists. The comparison doesn't need a pane for every version or
   for the ancestor. Keep overlapping Markdown text
   intact rather than interleaving words. **Keep both** for text blocks is an
   optional shortcut, not a default.
4. **Stage and commit.** **Stage resolution** explicitly saves the reviewed
   result to the local staging set. Closing the preview stages nothing.
   The normal **Commit** action makes the resolution part of history. The
   committed revision supersedes every competing branch, even if its content
   comes from only one. Before staging, check that the preview still refers
   to the current branches. If
   they changed, keep the user's result visible and ask them to review the
   updated state instead of staging it against the old branches.

Expose **Discard staged change** for an individual document in the shared app
UI, including Android, using the existing per-document reset semantics. Make
clear that it discards the saved local draft, not committed history. Retry
importing synchronized revisions once the last staged draft is gone. This
action is useful independently of the merge redesign and can ship first.

## Boundaries for implementation

- Keep the staging guard for explicitly saved drafts. The fix is to stop
  creating a draft on detection, not to bypass the guard or silently drop
  existing drafts. The current state model does not distinguish a previously
  generated draft from one the owner edited.
- `baza` owns revision comparison, merge preparation, and staging.
  `baza/src/baza/mod.rs` currently stages merges during refresh;
  `baza/src/merge/` owns field-aware comparison; `DocumentHead` stores
  committed branches separately from the staged version. The shared React UI
  owns presentation; update both sides of the [UI API](../specs/api.md) for
  any new operations.
- Refresh must notice new committed storage even if the local state file
  hasn't changed. Review the cached-state fast path in
  `baza/src/baza_manager/manager_state.rs`; verify the running-app path, not
  just a fresh launch.
- This proposal doesn't call for a dedicated sync-status screen or depend on
  the draft P2P transport.

## Acceptance checks

- **Two devices:** Open a conflict preview on each without staging anything.
  Stage and commit the resolution on one, then sync its storage. The other
  picks up the committed result without a second commit, reset, or app-data
  clear. A preview still open on that device cannot stage against old branches.
- **Overlapping Markdown:** Two branches append different bullet blocks at
  the same position; one also adds a link elsewhere. The preview keeps the
  link and shows both bullet blocks intact for review. A change confined to
  one branch, such as a full body rewrite while the other edits the title,
  appears in the preview without prompting about the body.
- **Three branches:** Three branches change the same text block, with two
  producing identical text. The preview shows two distinct choices. Choosing
  one and committing leaves a single current revision that supersedes all
  three branches.
- **Saved draft:** A manually staged resolution survives incoming sync.
  Discarding that draft leaves any other staged changes intact. When the
  last staged change is discarded, refresh can apply the incoming resolution.