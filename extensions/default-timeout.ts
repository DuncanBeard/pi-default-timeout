import { isToolCallEventType, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

const SHELL_TOOLS = ["bash", "powershell"] as const;
const SETTING = "defaultShellTimeout";
const FALLBACK_SECONDS = 600;
const MAX_SECONDS = 2147483; // pi's MAX_TIMEOUT_MS / 1000

type Parsed = { kind: "ok"; seconds: number } | { kind: "absent" } | { kind: "invalid"; value: unknown };

function parse(settings: object): Parsed {
	const value: unknown = Reflect.get(settings, SETTING);
	if (value === undefined) return { kind: "absent" };
	if (typeof value === "number" && Number.isFinite(value) && value > 0 && value <= MAX_SECONDS) {
		return { kind: "ok", seconds: value };
	}
	return { kind: "invalid", value };
}

export default function (pi: ExtensionAPI) {
	const current = () => {
		const parsed = parse(pi.getSettings());
		return { parsed, seconds: parsed.kind === "ok" ? parsed.seconds : FALLBACK_SECONDS };
	};
	const guideline = (seconds: number) =>
		`Commands without a \`timeout\` stop after ${seconds} seconds. Pass a larger \`timeout\` for commands expected to run longer, such as full builds, installs or test suites.`;

	pi.on("session_start", async (_event, ctx) => {
		const { parsed } = current();
		if (parsed.kind === "invalid") {
			ctx.ui.notify(
				`${SETTING} must be a number of seconds between 0 and ${MAX_SECONDS}, got ${JSON.stringify(parsed.value)}. Using ${FALLBACK_SECONDS}.`,
				"warning",
			);
		}
	});

	pi.on("tool_call", async (event) => {
		if (!isToolCallEventType("bash", event) && !isToolCallEventType("powershell", event)) return;
		if (event.input.timeout === undefined) event.input.timeout = current().seconds;
	});

	pi.on("before_agent_start", async (event) => {
		const options = event.systemPromptOptions;
		const text = guideline(current().seconds);
		const guidelines = (options.toolGuidelines ??= {});
		for (const name of SHELL_TOOLS) {
			if (!options.selectedTools?.includes(name)) continue;
			const bullets = (guidelines[name] ??= []);
			if (!bullets.includes(text)) bullets.push(text);
		}
	});
}
