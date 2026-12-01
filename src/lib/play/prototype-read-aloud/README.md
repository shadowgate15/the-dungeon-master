# PROTOTYPE: Read aloud control (issue 426), throwaway

Three variants of the Read aloud control on a Narration, mounted in the real `Timeline.svelte`
and switched with `?variant=A|B|C` (or ← →). Audio is a stub on the browser's `speechSynthesis`,
with a fake "generating" delay standing in for the Host's engine. See `reader.svelte.ts`.

- **A, Corner icon**: a quiet 🔈 in the bubble's corner. It shows a spinner, then a filled ■, and rings the bubble while playing. Stop resets.
- **B, Footer + follow along**: a labelled "▶ Read aloud as the innkeeper" or "▶ Read the recap" under the text. It shows Preparing… with Cancel, then highlights the read text above a progress line. Stop pauses, with Resume, From the start and ✕.
- **C, Gutter + dock**: a gutter button outside the bubble (the NPC's initial on voiced entries) and an accent rule on the entry being read. A mini player under the timeline shows the speaker, progress, Jump to and Stop. After Stop it stays 5s with Replay.

All three: one Narration plays at a time, and pressing another entry cancels the one playing.

## Run

```sh
pnpm dev
pnpm fake-dm <campaign folder> scripts/fake-dm/examples/prototype-read-aloud.ts
# open the Campaign's play screen and add ?variant=B
```

`shots/` holds each variant in each state: idle, generating, playing, switched to the Recap mid-play, and stopped.
