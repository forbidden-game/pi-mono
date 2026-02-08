import { describe, expect, it } from "vitest";
import { isSafePlanModeCommand } from "../examples/extensions/codex-plan-mode/safety.js";

describe("isSafePlanModeCommand", () => {
	it("allows read-only commands", () => {
		expect(isSafePlanModeCommand("ls -la")).toBe(true);
		expect(isSafePlanModeCommand("cat README.md")).toBe(true);
		expect(isSafePlanModeCommand("git status")).toBe(true);
		expect(isSafePlanModeCommand("rg plan-mode packages")).toBe(true);
	});

	it("blocks file/system mutations", () => {
		expect(isSafePlanModeCommand("rm -rf dist")).toBe(false);
		expect(isSafePlanModeCommand("echo hi > out.txt")).toBe(false);
		expect(isSafePlanModeCommand("mkdir tmp")).toBe(false);
		expect(isSafePlanModeCommand("sudo reboot")).toBe(false);
	});

	it("blocks git/package writes", () => {
		expect(isSafePlanModeCommand("git add .")).toBe(false);
		expect(isSafePlanModeCommand("git commit -m test")).toBe(false);
		expect(isSafePlanModeCommand("npm install vitest")).toBe(false);
		expect(isSafePlanModeCommand("yarn add react")).toBe(false);
	});

	it("rejects unknown commands by default", () => {
		expect(isSafePlanModeCommand("custom-script.sh")).toBe(false);
	});
});
