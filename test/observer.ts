import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Loaded after the package so it sees the input as the tool will run with it.
export default function (pi: ExtensionAPI) {
	pi.on("tool_call", async (event) => {
		process.stderr.write(`OBSERVED ${event.toolName} timeout=${JSON.stringify(Reflect.get(event.input, "timeout"))}\n`);
	});
}
