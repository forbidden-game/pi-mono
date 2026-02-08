import { describe, expect, it } from "vitest";
import {
	buildRequestUserInputResponse,
	REQUEST_USER_INPUT_UNAVAILABLE_MESSAGE,
	validateRequestUserInputArgs,
} from "../examples/extensions/codex-plan-mode/request-user-input.js";
import type { RequestUserInputArgs } from "../examples/extensions/codex-plan-mode/types.js";

const validArgs: RequestUserInputArgs = {
	questions: [
		{
			id: "scope",
			header: "Scope",
			question: "Which scope should we use?",
			options: [
				{ label: "Narrow", description: "Smallest safe change" },
				{ label: "Broad", description: "Wider refactor" },
			],
		},
	],
};

describe("validateRequestUserInputArgs", () => {
	it("accepts one to three questions with options", () => {
		expect(validateRequestUserInputArgs(validArgs)).toBeNull();
	});

	it("rejects empty question list", () => {
		expect(validateRequestUserInputArgs({ questions: [] })).toBe(
			"request_user_input requires one to three questions",
		);
	});

	it("rejects more than three questions", () => {
		const args: RequestUserInputArgs = {
			questions: [
				...validArgs.questions,
				{ ...validArgs.questions[0], id: "q2" },
				{ ...validArgs.questions[0], id: "q3" },
				{ ...validArgs.questions[0], id: "q4" },
			],
		};

		expect(validateRequestUserInputArgs(args)).toBe("request_user_input requires one to three questions");
	});

	it("rejects questions with empty options", () => {
		const args: RequestUserInputArgs = {
			questions: [{ ...validArgs.questions[0], options: [] }],
		};

		expect(validateRequestUserInputArgs(args)).toBe(
			"request_user_input requires non-empty options for every question",
		);
	});
});

describe("buildRequestUserInputResponse", () => {
	it("creates codex-compatible answer mapping", () => {
		const response = buildRequestUserInputResponse([
			{ id: "scope", value: "Narrow" },
			{ id: "risk", value: "Low" },
		]);

		expect(response).toEqual({
			answers: {
				scope: { answers: ["Narrow"] },
				risk: { answers: ["Low"] },
			},
		});
	});
});

describe("REQUEST_USER_INPUT_UNAVAILABLE_MESSAGE", () => {
	it("matches codex default-mode message", () => {
		expect(REQUEST_USER_INPUT_UNAVAILABLE_MESSAGE).toBe("request_user_input is unavailable in Default mode");
	});
});
