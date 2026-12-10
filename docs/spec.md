# Open Bot Avatar Spec — Rive profile v0.1 (draft)

Status: proposed creator/runtime contract, not yet implemented or certified. The objective is author once in Rive, export one compliant `.riv` file, upload in Gourd Bot, preview, and immediately animate from Bot activity without writing an integration. Other applications may adopt this contract. The MIT license applies to this specification; avatar authors retain their own artwork rights.

## Creator contract

A single self-contained `.riv` file MUST include:
- An artboard named `BotAvatar`, with a square 512 × 512 design canvas, transparent background and sufficient internal margin to survive circular cropping.
- A state machine named `BotAvatarV1` associated with the artboard.
- A default instance of a View Model named `BotAvatarV1` containing a data-bound enum property `activity` (values below, case-sensitive; default `idle`). Host owns this property; artboard logic must not change it.
- A stable rest pose and continuous motion states for every required activity. All poses should share the same rig and coordinate system. No external assets, network dependencies, custom scripts, audio, external URL actions or application callbacks. Embed permitted artwork and fonts; only distribute assets the creator has rights to.
- A usable reduced-motion pose and static thumbnail derived from the authored idle pose; the host can generate these as part of import without another uploaded file.

Optional data-bound color properties `accent` and `foreground` may adapt the artwork to the selected host theme; if omitted, use the authored palette. Optional Boolean `reducedMotion` defaults to false. The host may instead freeze playback on the stable pose and display activity through a readable status label.

### Required activity enum

| Value | Meaning |
| --- | --- |
| inactive | Bot is explicitly unavailable or disconnected; not merely off-screen. |
| idle | Available, no active work. |
| listening | User is entering a message / preparing input; no microphone access. |
| thinking | Awaiting model output before response or activity. |
| working | Executing a tool or background task. |
| awaitingApproval | Waiting on an explicit user decision. |
| responding | Visible reply is streaming. |
| success | Run completed successfully; transient state. |
| error | Run failed or was interrupted; host status remains authoritative. |

The terms describe observable application events, not inferred model cognition. A creator can reuse a pose for states if it remains legible. Optional expressions and decorative idle motion never alter the semantic state, trigger host actions, or imply a capability that the host does not provide.

## Motion and interruption (normative)

- The latest host activity wins; an activity change must start transitioning on the next rendered frame. No waiting for an animation loop, hard-coded entry/exit sequence, or previously started transition.
- Blend from the currently displayed pose, even during a blend. Do not reset to the idle/rest pose, restart the outgoing animation, or queue stale intermediate states.
- Author looping timelines and state-machine transitions on a shared rig. Configure transitions to allow exit during transition, with no required exit time; use Any State or equivalent guarded paths covering every target. A blend duration of 120–250 ms is a recommended starting point, not a guarantee of continuity. Tune poses and timing visually.
- Rapid sequences (thinking → working → responding → error → idle) and repeated assignments must be safe; the same value is idempotent and must not restart playback.
- Reduced-motion mode prioritizes stable poses and no decorative looping. The host shows accessible text status separately; motion is not the sole status indicator.

Rive documents [data-bound enums](https://rive.app/blog/getting-started-with-data-binding) and [allowing exits during transitions](https://rive.app/changelog). These are capabilities, not evidence that a particular authored rig passes continuity on every player. Validate the exact authoring pattern and runtime versions before freezing v1.

## Authoring workflow

1. Open the future downloadable reference `.riv` template in Rive. Preserve the named artboard, state machine, view model and enum. Replace the character artwork/rig and author the activity poses.
2. Preview all activity values; switch at arbitrary moments, including during blends. Inspect rapid interruptions and reduced-motion behavior.
3. Export a self-contained .riv for runtime playback. Rive's [current free exports include a splash screen](https://rive.app/pricing); splash-free authoring/export is a paid creator feature. Gourd playback itself has no Rive runtime royalties.
4. In Gourd, choose Bot → Edit avatar → Upload Rive avatar. The app validates and previews all states; select Apply only after successful validation. A conforming file requires no per-state configuration or code from the creator.

## Host architecture (proposed)

- Shared versioned `AvatarActivity` contract in the presentation layer; derive one authoritative state from run, tool, approval and composer events. For simultaneous signals, error/terminal state for the current run, approval, active tool, streaming, thinking, local composing, idle; unavailable if no active run and unavailable. Ignore obsolete run events via run ID and ordering; prevent success timers from overriding a newer run. Success settles to idle on a brief host timer, interruptible by new activity.
- Rive adapter for web and React Native/iOS/Android; future desktop can use the web adapter. Bind the per-instance View Model and update only the enum/color/reduced-motion properties. Do not reload the file, recreate the state machine or remount the renderer on activity updates. Reuse the original Gourd static avatar as fallback. Keep upload/import separate from animation rendering and Bot inference.
- For multi-user applications, store validated avatar assets by content hash and ownership using authenticated storage; save an avatar reference per Bot. Never embed raw chat messages, API keys, memory or connector data in View Models. Do not permit callbacks that send messages, open URLs, start requests or invoke tools. Validate allowed content with a version-pinned parser and runtime; if a feature cannot be safely inspected/disabled, reject until supported. Decode/render untrusted assets with strict size/resource limits and isolation appropriate to each platform; no network asset fetches. Keep original avatar on validation failure.
- Preview with synthetic state controls and clear errors for missing/mismatched names, enum values or unsupported features. Imported files remain private unless the owner separately chooses to share. Pause invisible/background rendering and release unused resources. Device cache stores only owner-authorized asset bytes.

## Creator playground (developer preview)

The standalone [avatar playground](../README.md) is the first implementation milestone: local file selection, nine state buttons, adjustable rapid interruption test, and readable diagnostics. A free-plan reference binary (with Rive splash) and independently authored [OpenRive candidates](../reference/openrive/README.md) are included. Tooling is not normative; a new file must meet the contract and use its legitimate authoring/export route. Native conformance remains pending.

## Empirical conformance gate

Before accepting production uploads or labeling v1 stable:
- Publish an original reference character and editable Rive source/template under an explicit reuse license; include creator instructions and a test preview.
- Validate a second independently authored character, upload a single file, automatically detect and play every state with zero manual mapping.
- Run deterministic state transitions at the beginning, middle and end of each loop, every ordered state pair, and during ongoing blends. At 60 Hz inspect captured frame sequences for continuity (no rest-pose flash, obsolete transition, hard pose snap, clipping, dropped animation). Verify latest state wins and reduced motion. Include repeated interrupts at 30–80 ms spacing and repeated same-state updates.
- Test invalid, unsupported, oversized and corrupt assets; no crash, unexpected network access or change to existing avatar. Verify separate Bots/instances cannot leak or override each other's activity.
- Measure performance on visible list rows and the selected Bot, background suspension, accessibility text status, and true web/current native iOS/Android playback. Pin compatible runtime versions; do not assume Expo Go supports native Rive or spend on builds until the prototype is justified.
- Document actual supported platforms, authoring/export constraints and measured shortcomings. This draft does not assert a working upload feature.

Reference: [Rive runtime and platform overview](https://rive.app/use-cases), [Rive data binding concepts](https://rive.app/blog/getting-started-with-data-binding).

## Experimental additional profile

The [sprite atlas profile draft](sprite-atlas-profile.md) reuses the nine activity names but is not part of Rive conformance.
