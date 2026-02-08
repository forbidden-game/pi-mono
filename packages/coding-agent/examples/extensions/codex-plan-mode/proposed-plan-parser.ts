import type { ProposedPlanParseResult } from "./types.js";

const OPEN_TAG = "<proposed_plan>";
const CLOSE_TAG = "</proposed_plan>";

export function parseProposedPlanBlocks(text: string): ProposedPlanParseResult {
	let cursor = 0;
	let strippedText = "";
	let lastPlanText: string | null = null;
	let hadPlanBlock = false;

	while (cursor < text.length) {
		const openIndex = text.indexOf(OPEN_TAG, cursor);
		if (openIndex < 0) {
			strippedText += text.slice(cursor);
			break;
		}

		hadPlanBlock = true;
		strippedText += text.slice(cursor, openIndex);

		const planStart = openIndex + OPEN_TAG.length;
		const closeIndex = text.indexOf(CLOSE_TAG, planStart);
		if (closeIndex < 0) {
			lastPlanText = text.slice(planStart);
			cursor = text.length;
			break;
		}

		lastPlanText = text.slice(planStart, closeIndex);
		cursor = closeIndex + CLOSE_TAG.length;
	}

	return {
		planText: lastPlanText,
		strippedText,
		hadPlanBlock,
	};
}

export function extractLastProposedPlan(text: string): string | null {
	return parseProposedPlanBlocks(text).planText;
}

export function stripProposedPlanBlocks(text: string): string {
	return parseProposedPlanBlocks(text).strippedText;
}
