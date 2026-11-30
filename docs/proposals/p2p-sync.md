# P2P Sync

Status: draft; not implemented.

This proposal covers connections and data exchange between one owner's devices.
[Personal Device Management](personal-device-management.md) defines pairing,
known peers, local sync settings, and recovery.

## When sync runs

**Sync** exchanges committed changes between known peers. It starts
automatically when both devices have enabled sync for each other, are
running, online, and unlocked, and meet the
[space password requirements](personal-device-management.md#change-the-space-password).
Alpha covers desktop and Android; Android
sync runs in the foreground only and resumes when the app returns to the
foreground and the other conditions are met. Arhiv waits for the local staging
set to clear before applying incoming revisions.

Arhiv uses Iroh for direct or relay-assisted connectivity. It remembers known
peer identities so they can reconnect as addresses change. Relays help online
devices connect; they provide neither offline delivery nor backups.

```text
Remembered device identity
            |
     Iroh connectivity
  (direct or relay-assisted)
            |
 Verify peer identity and check
 both sync switches and password status
            |
       Data sync
```

`arhiv` handles peer connections and sync eligibility; `baza` handles local data,
persistence, and merge. Peer sync uses a separate protocol from the loopback UI
API, whose browser and launcher authentication remains local.

Show whether sync is off, the peer is offline, the connection is starting, or
sync is in progress. Distinguish waiting for local staged changes, waiting for
a password update or conflict resolution, and failures. Show **Last synced**
as the time of the last completed exchange with that peer, separately from
its current status. A past exchange doesn't tell the owner whether anything
is pending now.

## History and alpha migration

In alpha, Arhiv trusts committed changes from an authenticated peer eligible
to sync, including changes it forwards from other devices. An off switch
stops direct exchange with that peer; it does not filter forwarded changes.
Instance IDs track revisions. Alpha authenticates the sender rather than
independently verifying original authorship with per-change signatures.

Existing Arhiv data moves through a manual or partly automated cutover. Bring
outstanding changes together before adopting a single baseline. Keep existing
history and its instance IDs. After cutover, the old file-sync copy is a
backup, not another live sync path for the same Arhiv.

## Transfer and merge

Start with the historical Changeset flow: request missing committed snapshots,
skip duplicates, and for ordinary incremental updates fetch required files
before committing the received changes. Adapt it to the current storage and
merge code rather than reviving the old network stack. Asset decryption keys
are stored in database metadata. The
[existing merge rules](../specs/merge-conflicts.md) handle concurrent revisions
and treat received snapshots as trusted committed history.

On a newly paired, empty device, open the workspace once the initial committed
record set is available; don't wait for all attachments. The owner can browse,
edit, and commit while attachments copy. Mark files still copying as
unavailable and keep their transfer running while edits are staged. The
staging gate still applies to incoming revisions. Do not report the initial
copy as complete while required files are outstanding.

After emergency **Restore from backup**, automatically merge missing
committed changes when the restored device and a known peer both enable sync
for each other.

## Design and validation work

- **Connection setup.** Verify the selected Iroh version's addressing, lookup,
  relay, and privacy behavior before choosing configuration or a wire format.
  Document exposed metadata, service dependencies, and actionable offline
  and failure states.
- **Sync boundary.** Define how peers verify identity, check both switches and
  password status before exchanging data, and stop an in-flight exchange
  when either switch is turned off. Verify that a switch stops direct exchange
  in both directions without changing any other peer relationship. Define
  what peer state is available while locked and what control messages are
  allowed while data sync is paused.
- **Sync lifecycle.** Define how automatic sync stops on lock or Android
  backgrounding and how received revisions wait while local changes are
  staged. Verify that file copying during initial sync can resume and that
  pending files remain distinguishable from lost files.
- **Safe transfer and recovery.** Define the transfer format, file handling,
  compatibility checks, resource limits, and recovery from interrupted
  transfers. Define how to handle conflicting content for a snapshot identity
  and avoid reintroducing history pruned by erasure. Verify that interrupted
  transfers don't publish partial committed record sets, that peers can
  forward changes without per-change signatures, and that a returning peer's
  missing committed changes merge automatically once both ends enable sync.

File-based sync alone avoids a new remote trust boundary but doesn't provide
integrated pairing or P2P sync. Offline store-and-forward would add persistent
intermediary storage and authorization rules; it is outside the online-only
scope.

Before implementation, resolve these design questions and identify focused
tests:

| Design question                                                                                      | Example the design must handle                                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Peer introductions and restored identity](personal-device-management.md#design-and-validation-work) | An introduction never flips a switch. Peers recognize a restored installation as a fresh identity without inheriting the old device's sync settings. |
| [Password changes and conflicts](personal-device-management.md#change-the-space-password)            | Conflicting password changes pause data sync between affected devices until the owner resolves them. Each device can still unlock locally.           |
| [Records with pending attachments](#transfer-and-merge)                                              | If the first attachment copy is interrupted after the owner edits or commits, their work remains intact and attachment copying resumes.              |

Any persistent format or document-contract changes must follow the existing
[migration and versioning rules](../specs/migration.md). The draft sets the
cutover policy but does not specify a migration procedure or claim storage
compatibility. When delivered, reconcile the affected
merge behavior,
[system threat model](../system-threat-model.md), and
[owner workflows](../guides/user-workflows.md). These still describe current
behavior.

## References

The previous Arhiv Changeset implementation is in the parent of `687f8db3`
(`remove baza network sync`). See `baza/src/sync/changeset.rs`,
`baza/src/sync/connection_ext.rs`, and `baza/src/sync/sync_manager.rs`. The
tests in `baza/src/tests/sync.rs` cover conflicts, staged changes, and file
transfer.

- [Secure Scuttlebutt: Feeds and Messages](https://spec.scuttlebutt.nz/feed/messages.html)
  — an example of verifying original authorship independently of the sending
  peer. Arhiv does not adopt that approach for committed changes in alpha.