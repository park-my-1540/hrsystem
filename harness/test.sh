#!/bin/bash
set -eo pipefail
npm run lint
npm run test:architecture
node --test harness/evals/*.test.mjs
npm run build
bash run.sh test
