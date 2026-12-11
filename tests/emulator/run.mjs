/**
 * Runs the Google-mode scenarios against the local Auth, Firestore and Functions emulators.
 *
 *   node tests/emulator/run.mjs
 *
 * Needs java, the firebase CLI, functions/lib built and functions/node_modules. The project is
 * `demo-smokeless`: the `demo-` prefix means nothing here can reach a real project. Everything the
 * emulators write goes to a temp folder.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = mkdtempSync(join(tmpdir(), 'smokeless-emu-'));
const link = join(dir, 'functions');

copyFileSync(join(app, 'firestore.rules'), join(dir, 'firestore.rules'));
symlinkSync(join(app, 'functions'), link, 'junction');
writeFileSync(
	join(dir, 'firebase.json'),
	JSON.stringify({
		firestore: { rules: 'firestore.rules' },
		functions: { source: 'functions' },
		emulators: {
			auth: { port: 9099 },
			firestore: { port: 8085 },
			functions: { port: 5001 },
			ui: { enabled: false },
		},
	}),
);

const vitest = `node "${join(app, 'node_modules/vitest/vitest.mjs')}" run tests/emulator --no-file-parallelism --root "${app}"`;
const result = spawnSync(
	`firebase emulators:exec --project demo-smokeless --only auth,firestore,functions "${vitest.replaceAll('"', '\\"')}"`,
	{ cwd: dir, stdio: 'inherit', shell: true },
);

unlinkSync(link);
rmSync(dir, { recursive: true, force: true });
process.exit(result.status ?? 1);
