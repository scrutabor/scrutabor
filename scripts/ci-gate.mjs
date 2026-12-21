// Only staging can use the shorter commit checks. Production always requires
// the complete suite for the exact object being deployed.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const REPO_URL = 'https://github.com/scrutabor/scrutabor.git';
const TIMEOUT_MS = 12 * 60 * 1000;
const POLL_MS = 20 * 1000;

/**
 * Whether to gate, and on what. 'skip' only when NOTHING says this is a
 * Pages build: a Pages environment whose commit variable is missing —
 * renamed, or withheld — must fail closed, not pass as "not a Pages
 * build". The other CF_PAGES_* variables are the witnesses that it is one.
 */
export function decide(env = process.env) {
	if (!Object.keys(env).some((name) => name.startsWith('CF_PAGES'))) return { mode: 'skip' };
	const sha = env.CF_PAGES_COMMIT_SHA;
	const branch = env.CF_PAGES_BRANCH;
	if (!sha || !/^[0-9a-f]{40}$/.test(sha) || !['staging', 'release'].includes(branch)) {
		return { mode: 'fail' };
	}
	const refs = [`refs/ci-green/${sha}`];
	if (branch === 'staging') refs.push(`refs/ci-stage/${sha}`);
	return { mode: 'gate', sha, refs };
}

export function verified(decision, output) {
	return (
		decision.mode === 'gate' &&
		output
			.split(/\r?\n/)
			.some((line) => decision.refs.some((ref) => line === decision.sha + '\t' + ref))
	);
}

// The gate runs only as the entry script — decide() is imported by its
// test, and an import that called process.exit would kill the test runner.
// The test also runs this file as a subprocess, so the entry path is
// itself under test and cannot silently stop gating deploys.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const decision = decide();
	if (decision.mode === 'skip') {
		// Not a Pages build (local run): nothing to gate.
		console.log('ci-gate: no Pages environment - skipping (local build)');
		process.exit(0);
	}
	if (decision.mode === 'fail') {
		console.error(
			'ci-gate: a Pages environment without an exact commit and recognized branch - there is no commit to verify, failing closed'
		);
		process.exit(1);
	}
	const sha = decision.sha;

	const started = Date.now();
	for (;;) {
		let out = '';
		try {
			out = execFileSync('git', ['ls-remote', REPO_URL, ...decision.refs], {
				encoding: 'utf8',
				timeout: 30_000
			});
		} catch {
			// transient network/remote failure - retry until the deadline
		}
		if (verified(decision, out)) {
			console.log(`ci-gate: verified ref present for ${sha}`);
			process.exit(0);
		}
		if (Date.now() - started > TIMEOUT_MS) {
			console.error(
				`ci-gate: no verified ref for ${sha} within ${TIMEOUT_MS / 60000} min - failing closed`
			);
			process.exit(1);
		}
		console.log('ci-gate: waiting for a verified ref...');
		await new Promise((resolve) => setTimeout(resolve, POLL_MS));
	}
}
