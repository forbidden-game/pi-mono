import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";
import { type Static, Type } from "@sinclair/typebox";
import type { RequestUserInputArgs, RequestUserInputQuestion, RequestUserInputResponse } from "./types.js";

const RequestUserInputOptionSchema = Type.Object({
	label: Type.String({ description: "Short option label shown to the user" }),
	description: Type.String({ description: "One short sentence explaining tradeoffs" }),
});

const RequestUserInputQuestionSchema = Type.Object({
	id: Type.String({ description: "Stable identifier for mapping answers" }),
	header: Type.String({ description: "Short label shown in the UI" }),
	question: Type.String({ description: "Question prompt shown to the user" }),
	isOther: Type.Optional(Type.Boolean({ description: "Allow free-form Other answer" })),
	isSecret: Type.Optional(Type.Boolean({ description: "Marks answer as sensitive" })),
	options: Type.Array(RequestUserInputOptionSchema, {
		description: "2-3 mutually exclusive options",
	}),
});

const RequestUserInputParamsSchema = Type.Object({
	questions: Type.Array(RequestUserInputQuestionSchema, {
		description: "Questions to ask the user",
		minItems: 1,
		maxItems: 3,
	}),
});

type RequestUserInputParams = Static<typeof RequestUserInputParamsSchema>;

const OTHER_OPTION = "Other";

export const REQUEST_USER_INPUT_UNAVAILABLE_MESSAGE = "request_user_input is unavailable in Default mode";
export const REQUEST_USER_INPUT_CANCELLED_MESSAGE = "request_user_input was cancelled before receiving a response";

function questionOptionsAreValid(question: RequestUserInputQuestion): boolean {
	return Array.isArray(question.options) && question.options.length > 0;
}

export function validateRequestUserInputArgs(args: RequestUserInputArgs): string | null {
	if (args.questions.length === 0 || args.questions.length > 3) {
		return "request_user_input requires one to three questions";
	}

	for (const question of args.questions) {
		if (!questionOptionsAreValid(question)) {
			return "request_user_input requires non-empty options for every question";
		}
	}

	return null;
}

export function buildRequestUserInputResponse(answers: Array<{ id: string; value: string }>): RequestUserInputResponse {
	const mapped: RequestUserInputResponse["answers"] = {};
	for (const answer of answers) {
		mapped[answer.id] = { answers: [answer.value] };
	}

	return { answers: mapped };
}

async function askSingleQuestion(
	question: RequestUserInputQuestion,
	ctx: ExtensionContext,
): Promise<string | undefined> {
	const includeOther = question.isOther !== false;
	const options = question.options.map((option, index) => {
		return `${index + 1}. ${option.label} - ${option.description}`;
	});

	if (includeOther) {
		options.push(OTHER_OPTION);
	}

	const title = `${question.header}: ${question.question}`;
	const selected = await ctx.ui.select(title, options);
	if (!selected) {
		return undefined;
	}

	if (includeOther && selected === OTHER_OPTION) {
		const customValue = await ctx.ui.input(title, question.isSecret ? "Type your answer" : "Type your answer");
		if (!customValue || customValue.trim().length === 0) {
			return undefined;
		}
		return customValue.trim();
	}

	const selectedIndex = options.indexOf(selected);
	if (selectedIndex < 0 || selectedIndex >= question.options.length) {
		return undefined;
	}

	return question.options[selectedIndex].label;
}

export function registerRequestUserInputTool(pi: ExtensionAPI, isPlanModeEnabled: () => boolean): void {
	pi.registerTool({
		name: "request_user_input",
		label: "Request User Input",
		description: "Request one to three short preference questions from the user and wait for answers.",
		parameters: RequestUserInputParamsSchema,
		async execute(_toolCallId, params: RequestUserInputParams, _signal, _onUpdate, ctx) {
			if (!isPlanModeEnabled()) {
				throw new Error(REQUEST_USER_INPUT_UNAVAILABLE_MESSAGE);
			}

			const validationError = validateRequestUserInputArgs(params);
			if (validationError) {
				throw new Error(validationError);
			}

			if (!ctx.hasUI) {
				throw new Error("request_user_input requires interactive mode with UI");
			}

			const answers: Array<{ id: string; value: string }> = [];
			for (const question of params.questions) {
				const value = await askSingleQuestion(question, ctx);
				if (value === undefined) {
					throw new Error(REQUEST_USER_INPUT_CANCELLED_MESSAGE);
				}
				answers.push({ id: question.id, value });
			}

			const response = buildRequestUserInputResponse(answers);
			const text = JSON.stringify(response);
			return {
				content: [{ type: "text", text }],
				details: response,
			};
		},
	});
}
