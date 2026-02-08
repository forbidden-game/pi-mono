import { describe, expect, it } from "vitest";
import {
	extractLastProposedPlan,
	parseProposedPlanBlocks,
	stripProposedPlanBlocks,
} from "../examples/extensions/codex-plan-mode/proposed-plan-parser.js";

describe("parseProposedPlanBlocks", () => {
	it("extracts plan content from a well-formed block", () => {
		const input = "Intro\n<proposed_plan>\n- Step 1\n- Step 2\n</proposed_plan>\nOutro";
		const result = parseProposedPlanBlocks(input);

		expect(result.hadPlanBlock).toBe(true);
		expect(result.planText).toBe("\n- Step 1\n- Step 2\n");
		expect(result.strippedText).toBe("Intro\n\nOutro");
	});

	it("uses the last plan when multiple blocks exist", () => {
		const input = "<proposed_plan>\n- old\n</proposed_plan>\nBody\n<proposed_plan>\n- new\n</proposed_plan>";
		const result = parseProposedPlanBlocks(input);

		expect(result.planText).toBe("\n- new\n");
		expect(result.strippedText).toBe("\nBody\n");
	});

	it("handles missing close tag", () => {
		const input = "Intro\n<proposed_plan>\n- Step 1\n- Step 2";
		const result = parseProposedPlanBlocks(input);

		expect(result.hadPlanBlock).toBe(true);
		expect(result.planText).toBe("\n- Step 1\n- Step 2");
		expect(result.strippedText).toBe("Intro\n");
	});

	it("returns no plan when block is absent", () => {
		const input = "No plan tags here";
		const result = parseProposedPlanBlocks(input);

		expect(result.hadPlanBlock).toBe(false);
		expect(result.planText).toBeNull();
		expect(result.strippedText).toBe(input);
	});
});

describe("convenience helpers", () => {
	it("extractLastProposedPlan returns last plan", () => {
		const input = "x<proposed_plan>a</proposed_plan>y<proposed_plan>b</proposed_plan>";
		expect(extractLastProposedPlan(input)).toBe("b");
	});

	it("stripProposedPlanBlocks removes all plan blocks", () => {
		const input = "before<proposed_plan>plan</proposed_plan>middle<proposed_plan>plan2</proposed_plan>after";
		expect(stripProposedPlanBlocks(input)).toBe("beforemiddleafter");
	});
});
