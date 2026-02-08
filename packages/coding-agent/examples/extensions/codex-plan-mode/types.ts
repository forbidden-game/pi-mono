export interface CodexPlanModeState {
	enabled: boolean;
	savedActiveTools: string[] | null;
	lastProposedPlan: string | null;
	pendingExecutionPrompt: boolean;
}

export interface PersistedCodexPlanModeState {
	enabled: boolean;
	savedActiveTools: string[] | null;
	lastProposedPlan: string | null;
}

export interface ProposedPlanParseResult {
	planText: string | null;
	strippedText: string;
	hadPlanBlock: boolean;
}

export interface RequestUserInputOption {
	label: string;
	description: string;
}

export interface RequestUserInputQuestion {
	id: string;
	header: string;
	question: string;
	isOther?: boolean;
	isSecret?: boolean;
	options: RequestUserInputOption[];
}

export interface RequestUserInputArgs {
	questions: RequestUserInputQuestion[];
}

export interface RequestUserInputAnswer {
	answers: string[];
}

export interface RequestUserInputResponse {
	answers: Record<string, RequestUserInputAnswer>;
}
