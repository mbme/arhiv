# Arhiv UI design

Arhiv is a quiet, compact workspace for finding, reading, and editing personal
records. Let the records draw attention during everyday use, and make it clear
what changes when the owner acts.

## Preserve context with cards

Use workspace cards for views the owner may want to keep open while doing
something else. A search can stay beside a record, and opening a reference can
bring another record into view without replacing the first. Use dialogs for
focused tasks that end with a choice or confirmation, not for browsing between
records.

The [workspace card styles](arhiv/src/ui/Workspace/CardContainer.css) define
the horizontal layout and scrolling. On a narrow screen, make each card usable
on its own: put its title, state, and actions on the card rather than relying on
a neighbor being visible.

Use named workspaces to keep independent sets of cards within one Arhiv. The
left list stays outside the scrolling cards when there's room and opens as a
temporary drawer on narrow screens. Keep the current workspace name visible.
Search and commit apply to the whole Arhiv.

Open archive-wide lists as ordinary cards in the current named workspace.
The chevron beside **Commit** opens a menu with **Show staged changes**. The
conflict badge opens **Merge conflicts**. These lists show affected records
rather than diffs.
Selecting a record opens it alongside the list. To inspect a list in another
workspace, reopen it there rather than moving the card. Keep inspection optional:
**Commit** acts on all staged changes without requiring either list to be open.

## Put records before chrome

In the [catalog](arhiv/src/ui/components/Catalog/Catalog.tsx), the title is the
main thing to scan. The cover or document-type icon helps identify the record;
type, date, and badges add context without competing with the title. In a
document card, give the title and content priority. Keep metadata and
backreferences easy to find without giving them equal visual weight.

Use the shared surfaces, typography, and focus styles in
[`index.css`](arhiv/src/ui/index.css). Reuse shared buttons, forms, and dialogs
rather than styling each screen separately. Use native controls for simple
interactions and Base UI when a composite control needs managed focus,
keyboard navigation, or popup positioning. Use Lucide for new generic icons
and keep document-type icons in
[`DocumentIcon.tsx`](arhiv/src/ui/components/DocumentIcon.tsx).

## Show what changed and what still needs action

Distinguish unsaved form edits, staged document changes, and committed history.
Use labels and feedback that make the scope clear: is this action changing one
record or committing the whole staging set? The
[owner workflow](docs/guides/user-workflows.md#2-create-edit-commit-or-discard)
defines those states and what commit and discard do.

Explain conflicts and erasure in words rather than relying on warning color.
For example, the erase dialog names the record and its history and asks for
typed confirmation.

## Keep controls usable across input modes and themes

Keep keyboard focus visible, give icon-only controls accessible names, and make
essential actions available without hover. When reviewing a new screen, try
its main path by keyboard and on a narrow touch viewport. Check that selected,
busy, disabled, and error states remain distinguishable in both light and dark
themes.