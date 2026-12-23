#!/usr/bin/env node

import { ConsoleKernel, ExpressCli } from '@point-hub/papi';

import { version } from './package.json';
import { ConsoleKernel as AppKernel } from './src/console';

// Initiate CLI
const cli = new ExpressCli('bun cli.ts', version);
// Register Papi Commands
await new ConsoleKernel(cli).register();
// Register Application Commands
await new AppKernel(cli).register();
// Build CLI
cli.run(process.argv);
