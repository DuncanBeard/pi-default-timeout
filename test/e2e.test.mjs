import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function runPi(settings, steps, prompts) {
	const dir = mkdtempSync(join(tmpdir(), "pi-default-timeout-"));
	writeFileSync(join(dir, "settings.json"), JSON.stringify(settings));
	const started = Date.now();
	const result = spawnSync(
		"pi",
		[
			"--mode", "json", "--no-session", "-ne",
			"-e", join(root, "test", "faux-provider.ts"),
			"-e", root,
			"-e", join(root, "test", "observer.ts"),
			"--provider", "faux", "--model", "scripted",
			...prompts,
		],
		{
			cwd: root,
			encoding: "utf8",
			timeout: 60_000,
			shell: process.platform === "win32",
			env: { ...process.env, PI_OFFLINE: "1", PI_CODING_AGENT_DIR: dir, FAUX_STEPS: JSON.stringify(steps) },
		},
	);
	const events = result.stdout.split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
	const toolEnds = events.filter((e) => e.type === "tool_execution_end");
	const assistantTexts = events
		.filter((e) => e.type === "message_end" && e.message.role === "assistant")
		.map((e) => e.message.content.filter((c) => c.type === "text").map((c) => c.text).join(""));
	return { events, toolEnds, assistantTexts, stderr: result.stderr, wallMs: Date.now() - started };
}

const bash = (command, timeout) => ({
	toolCall: { name: "bash", args: timeout === undefined ? { command } : { command, timeout } },
});
const resultText = (end) => end.result.content.map((c) => c.text ?? "").join("");

test("default applies to a call without a timeout", () => {
	const r = runPi({ defaultShellTimeout: 2 }, [bash("sleep 8"), { text: "done" }], ["go"]);
	assert.equal(r.toolEnds.length, 1);
	assert.equal(r.toolEnds[0].isError, true);
	assert.match(resultText(r.toolEnds[0]), /timed out after 2 seconds/);
	assert.ok(r.wallMs < 7500, `took ${r.wallMs}ms`);
});

test("an explicit timeout is kept", () => {
	const r = runPi({ defaultShellTimeout: 2 }, [bash("sleep 3", 20), { text: "done" }], ["go"]);
	assert.equal(r.toolEnds[0].isError, false);
	assert.match(r.stderr, /OBSERVED bash timeout=20\b/);
});

test("without the setting the call sees 600", () => {
	const r = runPi({}, [bash("echo hi"), { text: "done" }], ["go"]);
	assert.equal(r.toolEnds[0].isError, false);
	assert.match(r.stderr, /OBSERVED bash timeout=600\b/);
});

test("an invalid setting falls back to 600", () => {
	// JSON mode doesn't surface ctx.ui.notify, so the warning itself isn't asserted.
	const r = runPi({ defaultShellTimeout: "abc" }, [bash("echo hi"), { text: "done" }], ["go"]);
	assert.match(r.stderr, /OBSERVED bash timeout=600\b/);
});

test("out-of-range setting falls back to 600", () => {
	const r = runPi({ defaultShellTimeout: 0 }, [bash("echo hi"), { text: "done" }], ["go"]);
	assert.match(r.stderr, /OBSERVED bash timeout=600\b/);
});

test("the guideline appears exactly once on the second run", () => {
	const r = runPi({ defaultShellTimeout: 7 }, [{ reportSystem: true }, { reportSystem: true }], ["one", "two"]);
	assert.equal(r.assistantTexts.length, 2);
	const bullet = "Commands without a `timeout` stop after 7 seconds.";
	for (const text of r.assistantTexts) assert.equal(text.split(bullet).length - 1, 1);
});
