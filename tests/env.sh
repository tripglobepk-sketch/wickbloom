#!/usr/bin/env bash
# Environment for running Playwright in this sandbox (libraries fetched into /tmp/pwlibs).
export LD_LIBRARY_PATH=/tmp/pwlibs/usr/lib/x86_64-linux-gnu:/tmp/pwlibs/lib/x86_64-linux-gnu
export FONTCONFIG_FILE=/tmp/pwfonts.conf
export PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1
export NODE_PATH=/tmp/pw/node_modules
