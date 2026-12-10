# Open Bot Avatar

An open, MIT-licensed contract for animated AI assistant avatars. Author a character once in Rive, export a compliant `.riv` file, and an implementing app can automatically tell the character what its bot is doing.

**Status: v0.1 draft.** The browser playground, original reference and independently OpenRive-authored candidate avatars are working. Native conformance is not yet certified.

- [Specification](docs/spec.md)
- [Reference Rive source](reference/scene.rml)
- [Download reference avatar](public/gourd-reference-avatar.riv) (free-plan Rive splash screen retained)
- [OpenRive authoring workflow and 33 Gourd candidates](reference/openrive/README.md)
- [Download the independently authored robot](public/openrive-robot.riv)

## Try the playground

With Node.js 22.13+ and pnpm:

```sh
pnpm install
pnpm dev
```

Open http://127.0.0.1:4176. Select **Try reference avatar**, choose one of the 33 Gourd characters or the OpenRive robot from the character gallery, or choose your own .riv file. Switch all nine activity states, including rapid interruptions with the adjustable stress test. Files are read locally in the browser, not uploaded to a server. No account or Gourd dependency is required.

## Create an avatar

Use the open-source [OpenRive workflow](reference/openrive/README.md), or the official Rive editor or CLI, to author the artboard, activity state machine and named enum described in the specification. The reference source has nine poses on a shared rig, with early-exit transitions. Rive's free plan permits export with a splash screen; the official runtimes are MIT-licensed. The project does not remove the splash.

To reproduce the reference using Rive CLI 1.14.1:

```sh
rive reference --verify
rive reference --publish
```

Publishing a local .riv through the official CLI requires your own Rive authorization; no Gourd account is involved. Do not use a paid plan unless you choose one.

## Develop and test

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The static build is in `dist/`. Host on a dedicated unauthenticated origin with restrictive CSP; the playground is not a security certificate for untrusted Rive files. Production importers must validate active content and resource limits before decoding or rendering in an authenticated application.

Gourd Bot is the originating project; this specification is not exclusive to it.

## License

MIT. The included original reference artwork and authoring source are licensed under MIT. Rive tooling and runtimes have their own terms; the exported reference retains the required splash.
