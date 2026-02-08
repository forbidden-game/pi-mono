import type { AgentMessage } from "@mariozechner/pi-agent-core";
import type { AssistantMessage, TextContent } from "@mariozechner/pi-ai";
import { type ExtensionAPI, type ExtensionContext, isToolCallEventType } from "@mariozechner/pi-coding-agent";
import { Box, Key, Text } from "@mariozechner/pi-tui";
import { CODEX_PLAN_MODE_DEVELOPER_INSTRUCTIONS } from "./codex-plan-instructions.js";
import { extractLastProposedPlan, stripProposedPlanBlocks } from "./proposed-plan-parser.js";
import { registerRequestUserInputTool } from "./request-user-input.js";
import { isSafePlanModeCommand } from "./safety.js";
import type { CodexPlanModeState, PersistedCodexPlanModeState } from "./types.js";

const STATE_CUSTOM_TYPE = "codex-plan-mode-state";
const PROPOSED_PLAN_CUSTOM_TYPE = "codex-proposed-plan";
const IMPLEMENT_PLAN_MESSAGE = "Implement the plan.";
const PLAN_MODE_FLAG = "plan";
const PLAN_STATUS_KEY = "codex-plan-mode";
const PLAN_MODE_TOOLS = ["read", "bash", "grep", "find", "ls", "request_user_input"];
const IMPLEMENT_PLAN_YES = "Yes, implement this plan";
const IMPLEMENT_PLAN_NO = "No, stay in Plan mode";

function isAssistantMessage(message: AgentMessage): message is AssistantMessage {
	return message.role === "assistant" && Array.isArray(message.content);
}

function getAssistantText(message: AssistantMessage): string {
	return message.content
		.filter((block): block is TextContent => block.type === "text")
		.map((block) => block.text)
		.join("\n");
}

function stripPlanBlocksFromMessage(message: AgentMessage): AgentMessage {
	if (!isAssistantMessage(message)) {
		return message;
	}

	let changed = false;
	const nextContent = message.content.map((block) => {
		if (block.type !== "text") {
			return block;
		}

		const stripped = stripProposedPlanBlocks(block.text);
		if (stripped !== block.text) {
			changed = true;
			return { ...block, text: stripped };
		}

		return block;
	});

	if (!changed) {
		return message;
	}

	return { ...message, content: nextContent };
}

function findPersistedState(entries: unknown[]): PersistedCodexPlanModeState | undefined {
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i] as {
			type?: string;
			customType?: string;
			data?: PersistedCodexPlanModeState;
		};

		if (entry.type === "custom" && entry.customType === STATE_CUSTOM_TYPE && entry.data) {
			return entry.data;
		}
	}

	return undefined;
}

function persistState(pi: ExtensionAPI, state: CodexPlanModeState): void {
	const persisted: PersistedCodexPlanModeState = {
		enabled: state.enabled,
		savedActiveTools: state.savedActiveTools,
		lastProposedPlan: state.lastProposedPlan,
	};

	pi.appendEntry(STATE_CUSTOM_TYPE, persisted);
}

function resolvePlanModeTools(pi: ExtensionAPI): string[] {
	const available = new Set(pi.getAllTools().map((tool) => tool.name));
	return PLAN_MODE_TOOLS.filter((toolName) => available.has(toolName));
}

function updateStatus(ctx: ExtensionContext, state: CodexPlanModeState): void {
	if (!ctx.hasUI) {
		return;
	}

	ctx.ui.setStatus(PLAN_STATUS_KEY, state.enabled ? "[plan mode]" : undefined);
}

function enablePlanMode(pi: ExtensionAPI, ctx: ExtensionContext, state: CodexPlanModeState): void {
	if (state.enabled) {
		return;
	}

	state.savedActiveTools = pi.getActiveTools();
	state.enabled = true;
	state.pendingExecutionPrompt = false;

	const planModeTools = resolvePlanModeTools(pi);
	if (planModeTools.length > 0) {
		pi.setActiveTools(planModeTools);
	}

	if (ctx.hasUI) {
		ctx.ui.notify("Plan mode enabled (Codex-compatible semantics).", "info");
	}

	updateStatus(ctx, state);
	persistState(pi, state);
}

function disablePlanMode(pi: ExtensionAPI, ctx: ExtensionContext, state: CodexPlanModeState): void {
	if (!state.enabled) {
		return;
	}

	state.enabled = false;
	state.pendingExecutionPrompt = false;

	if (state.savedActiveTools && state.savedActiveTools.length > 0) {
		pi.setActiveTools(state.savedActiveTools);
	}
	state.savedActiveTools = null;

	if (ctx.hasUI) {
		ctx.ui.notify("Plan mode disabled.", "info");
	}

	updateStatus(ctx, state);
	persistState(pi, state);
}

export default function codexPlanModeExtension(pi: ExtensionAPI): void {
	const state: CodexPlanModeState = {
		enabled: false,
		savedActiveTools: null,
		lastProposedPlan: null,
		pendingExecutionPrompt: false,
	};

	registerRequestUserInputTool(pi, () => state.enabled);

	pi.registerMessageRenderer(PROPOSED_PLAN_CUSTOM_TYPE, (message, _options, theme) => {
		const box = new Box(1, 1, (text) => theme.bg("customMessageBg", text));
		const content = typeof message.content === "string" ? message.content : String(message.content);
		const heading = theme.fg("accent", "Proposed plan");
		box.addChild(new Text(`${heading}\n${content}`, 0, 0));
		return box;
	});

	pi.registerFlag(PLAN_MODE_FLAG, {
		description: "Start in Codex-compatible plan mode",
		type: "boolean",
		default: false,
	});

	pi.registerCommand("plan", {
		description: "Toggle Codex-compatible plan mode",
		handler: async (_args, ctx) => {
			if (state.enabled) {
				disablePlanMode(pi, ctx, state);
				return;
			}

			enablePlanMode(pi, ctx, state);
		},
	});

	pi.registerCommand("implement-plan", {
		description: "Exit plan mode and ask the model to implement the latest proposed plan",
		handler: async (_args, ctx) => {
			if (!state.lastProposedPlan) {
				if (ctx.hasUI) {
					ctx.ui.notify("No proposed plan found yet.", "warning");
				}
				return;
			}

			if (state.enabled) {
				disablePlanMode(pi, ctx, state);
			}

			pi.sendUserMessage(IMPLEMENT_PLAN_MESSAGE);
		},
	});

	pi.registerShortcut(Key.ctrlAlt("p"), {
		description: "Toggle Codex plan mode",
		handler: async (ctx) => {
			if (state.enabled) {
				disablePlanMode(pi, ctx, state);
				return;
			}

			enablePlanMode(pi, ctx, state);
		},
	});

	pi.on("session_start", async (_event, ctx) => {
		const persistedState = findPersistedState(ctx.sessionManager.getEntries());
		if (persistedState) {
			state.enabled = persistedState.enabled;
			state.savedActiveTools = persistedState.savedActiveTools;
			state.lastProposedPlan = persistedState.lastProposedPlan;
		}

		if (pi.getFlag(PLAN_MODE_FLAG) === true) {
			state.enabled = true;
		}

		state.pendingExecutionPrompt = false;

		if (state.enabled) {
			if (!state.savedActiveTools || state.savedActiveTools.length === 0) {
				state.savedActiveTools = pi.getActiveTools();
			}

			const planModeTools = resolvePlanModeTools(pi);
			if (planModeTools.length > 0) {
				pi.setActiveTools(planModeTools);
			}
		}

		updateStatus(ctx, state);
		persistState(pi, state);
	});

	pi.on("before_agent_start", async (event) => {
		if (!state.enabled) {
			return;
		}

		return {
			systemPrompt: `${event.systemPrompt}\n\n${CODEX_PLAN_MODE_DEVELOPER_INSTRUCTIONS}`,
		};
	});

	pi.on("context", async (event) => {
		if (!state.enabled) {
			return;
		}

		const nextMessages = event.messages.map(stripPlanBlocksFromMessage);
		return { messages: nextMessages };
	});

	pi.on("tool_call", async (event) => {
		if (!state.enabled) {
			return;
		}

		if (isToolCallEventType("bash", event) && !isSafePlanModeCommand(event.input.command)) {
			return {
				block: true,
				reason: `Plan mode blocked this command. Only read-only commands are allowed.\nCommand: ${event.input.command}`,
			};
		}
	});

	pi.on("turn_start", async () => {
		state.pendingExecutionPrompt = false;
	});

	pi.on("turn_end", async (event) => {
		if (!state.enabled || !isAssistantMessage(event.message)) {
			return;
		}

		const fullText = getAssistantText(event.message);
		const planText = extractLastProposedPlan(fullText);
		if (!planText || planText.trim().length === 0) {
			return;
		}

		state.lastProposedPlan = planText.trim();
		state.pendingExecutionPrompt = true;

		pi.sendMessage({
			customType: PROPOSED_PLAN_CUSTOM_TYPE,
			content: state.lastProposedPlan,
			display: true,
		});

		persistState(pi, state);
	});

	pi.on("agent_end", async (_event, ctx) => {
		if (!state.enabled || !state.pendingExecutionPrompt || !state.lastProposedPlan) {
			return;
		}

		state.pendingExecutionPrompt = false;
		persistState(pi, state);

		if (!ctx.hasUI || ctx.hasPendingMessages()) {
			return;
		}

		const choice = await ctx.ui.select("Implement this plan?", [IMPLEMENT_PLAN_YES, IMPLEMENT_PLAN_NO]);
		if (choice !== IMPLEMENT_PLAN_YES) {
			return;
		}

		disablePlanMode(pi, ctx, state);
		pi.sendUserMessage(IMPLEMENT_PLAN_MESSAGE);
	});
}
