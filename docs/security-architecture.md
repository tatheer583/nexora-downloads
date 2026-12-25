# Security and privacy boundaries

The renderer calls a preload bridge. Main-process handlers check the requesting window and local frame and control privileged actions. A restricted renderer does not imply offline main-process execution.

The workspace database and exported files can contain readable records. Desktop credential fields use available OS protection or fall back to session memory. The CLI does not accept keys in arguments. A temporary replacement key can expire while an older protected key remains stored. Remove the profile to clear its dedicated local slot. Stop active tasks, close other processes and manage backups separately. For remote revocation use the issuer's controls.

Provider discovery, updates, CLI authentication and model calls can send data off-device. Update metadata and downloads rely on existing trusted origins and checksum checks. An installer checksum does not establish publisher identity. Do not run live updates in a rehearsal. Rights, live account behavior, signing, native desktop behavior and release compliance remain under review.
