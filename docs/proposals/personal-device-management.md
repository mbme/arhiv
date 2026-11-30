# Personal Device Management

Status: draft; not implemented.

One owner uses an Arhiv space—their records, files, and committed history—on
their own devices. This proposal covers pairing, known peers, local sync
preferences, passwords, and device recovery.
[P2P sync](p2p-sync.md) covers connections and data exchange. Hosted accounts,
multi-user sharing, and roles are out of scope. Existing
[UI authentication](../specs/authentication.md) governs local access only.

## Pair a device

The first-run choices are **Create new Arhiv**, **Pair device**, and
**Restore from backup**. The owner chooses a password when creating a new
space. A device joining an existing space uses that space's current shared
password and needs approval from an existing device. Devices have equal
authority to approve pairing; no designated device or third device is needed.

Open **Pair device** on both devices. The device being added shows a pairing
code as a QR code and copyable text. On the approving device, scan, paste,
or type the code; no camera is required, and the code need not be short.
Verify the space password locally on the approving device when approval
takes effect. An unlocked UI, cached storage key, or OS
authentication is not a substitute. This guards against misuse of an unattended
unlocked UI, not a compromised OS or extracted secrets.

The code identifies the intended device and binds approval to that attempt.
Each device generates its own private identity. The joining device receives
data keys only after approval, over the authenticated, protected pairing
connection. Direct pairing makes the two devices known to each other and
the pairing UI tells the owner that pairing will start sync.

## Known peers and sync settings

A **known peer** is a device whose verified identity this device remembers
for the space. The **Devices** settings list known peers, offer **Pair device**,
and let the owner turn sync with each peer on or off on this device.

Devices can learn about other peers through verified introductions during
pairing and over existing sync connections. Introductions can spread over time.

| How the device becomes known | Initial sync setting                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| Direct pairing               | On at both ends for the two devices being paired.                                        |
| Verified introduction        | Off for the newly learned peer.                                                          |
| Emergency restore            | Off for all remembered peers on the restored installation, regardless of prior settings. |

An introduction never changes an existing switch.

Both devices must enable sync for each other. Turning it off at either end
stops direct exchange in both directions. It doesn't forget the peer, change
any other device's settings, or require pairing again to resume. There is no
space-wide **Remove device** action. To stop syncing directly with a device
everywhere, turn off its switch on each of the other devices.

The switch controls a direct connection, not where data can ultimately go:
changes can still reach the peer through another device. Turning sync off
cannot erase copies or invalidate data keys the peer already has. Coordinated
data-key rotation is deferred; if introduced, it is a separate action the owner
explicitly requests.

## Change the space password

The [key lifecycle](../specs/key-lifecycle.md) separates the local password
wrapper from the storage master key. A password change rewraps the same key;
it does not revoke existing copies.

Change the space password from any device. Another device can still unlock its
local copy with its previous password. Once it learns about the change, it must
adopt the current password before resuming data sync. The owner enters the
new password once on each device. If the owner makes
conflicting changes on disconnected devices, each keeps its local password;
data sync between the affected devices pauses until the owner chooses a
password to converge on.

If the owner forgets a device's previous local password, alpha can pair a fresh
copy using the current space password. Leave the old locked copy intact;
pairing a fresh copy does not recover its unsynced work.

## Emergency restore

Emergency **Restore from backup** recovers the same space with a fresh device
identity. The encrypted backup contains the known-peer list and the recovery
authority needed to establish that new identity. A later space password change
does not invalidate recovery authority in an older backup.

Review the remembered devices and turn sync on only for peers the owner wants
to sync with. Peers recognize the new identity through recovery
rather than individual re-pairing; they must enable sync for the new identity
on their side as well. The new installation doesn't take over the old identity
or change its settings on other devices. If the old device turns up, the owner
decides whether to enable sync with it.

Keep this workflow distinct from ordinary in-place backup restore.

## Design and validation work

- **Pairing.** Define the code contents, how the joining device proves it knows
  the current password, how approval is bound to the intended device, and how
  interruption is handled. Verify all three entry methods and that missing,
  wrong-password, or cancelled confirmation neither enables sync nor discloses
  data keys. Define confirmation lifetime and failed-attempt handling. Decide
  whether a device that hasn't learned about a password change can approve a
  new pairing with the old password.
- **Known peers.** Define how introductions establish verified identities and
  how repeated introductions are handled without changing local preferences.
  Verify that a later introduction makes a peer visible but does not turn sync
  on, including when that peer was already known and switched off.
- **Password changes.** Define local wrapping, how peers verify adoption
  without sending the password, and how the owner resolves concurrent changes.
  Define the control exchange needed to resolve a change while data sync is
  paused.
- **Restore.** Define how the encrypted backup protects recovery authority
  and how peers verify and discover the restored identity without re-pairing or
  carrying permissions over from the old identity. Verify recovery without a
  surviving device, including from an older backup, and verify that neither an
  introduction nor a reconnect silently enables sync.

When delivered, reconcile the affected
[key lifecycle](../specs/key-lifecycle.md),
[system threat model](../system-threat-model.md),
[backup and restore](../specs/backup-restore.md), and
[owner workflows](../guides/user-workflows.md). These still describe current
behavior.