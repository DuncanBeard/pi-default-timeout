import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { fauxAssistantMessage, fauxProvider, fauxText, fauxToolCall } from "@earendil-works/pi-ai";

// FAUX_STEPS is a JSON array of { toolCall: { name, args } } | { text } | { reportSystem: true }.
export default function (pi: ExtensionAPI) {
	const steps: any[] = JSON.parse(process.env.FAUX_STEPS ?? "[]");
	const faux = fauxProvider({ provider: "faux", models: [{ id: "scripted" }] });
	faux.setResponses(
		steps.map((step) => (context) => {
			if (step.toolCall) {
				return fauxAssistantMessage(fauxToolCall(step.toolCall.name, step.toolCall.args), { stopReason: "toolUse" });
			}
			if (step.reportSystem) {
				const system = JSON.stringify(context.messages.filter((m: any) => m.role === "system"));
				return fauxAssistantMessage(fauxText("SYSTEM:" + system));
			}
			return fauxAssistantMessage(fauxText(step.text));
		}),
	);
	pi.registerProvider(faux.provider);
}
