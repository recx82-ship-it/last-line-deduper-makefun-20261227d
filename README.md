# Last-Line Deduper

[![make.fun bounty](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![make.fun rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/recx82-ship-it/last-line-deduper-makefun-20261227d/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![make.fun reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/recx82-ship-it/last-line-deduper-makefun-20261227d/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

A Node program that keeps one copy of each distinct line of a text file, the copy at its last occurrence, in the order of those last occurrences. It reads the one file in the input directory and writes the answer with the same id in the output directory, comparing lines byte for byte and splitting only on LF. One forward pass records line starts; the lines are then walked backwards against a custom open-addressing hash table over a typed array (lines of at most 8 bytes packed into two words as their whole identity, longer lines hashed over all their bytes and confirmed by a full byte compare), and kept lines are compacted in place in the input buffer.

Run it with:

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

Referral code: 17s3abg9

MIT License - see LICENSE.
