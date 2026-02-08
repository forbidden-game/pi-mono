# Codex Plan Mode Extension

Codex CLI style plan mode implemented as a pi extension.

## Features

- Plan mode toggle via `/plan`, `--plan`, or `Ctrl+Alt+P`
- Read-only tool profile while plan mode is active
- Bash safety guard for destructive commands
- Codex-compatible `request_user_input` tool
- Extracts `<proposed_plan>...</proposed_plan>` from assistant output
- Prompts `Implement this plan?` after a plan is produced

## Commands

- `/plan` - Toggle plan mode
- `/implement-plan` - Exit plan mode and send `Implement the plan.`

## Usage

```bash
pi -e ./examples/extensions/codex-plan-mode/index.ts --plan
```

Without `--plan`, you can enable it later with `/plan`.

## Behavior

When enabled:

- Active tools are restricted to `read,bash,grep,find,ls,request_user_input`
- `before_agent_start` appends Codex-style plan-mode instructions
- Assistant `<proposed_plan>` blocks are extracted and shown in a custom message
- Assistant context has plan blocks stripped to reduce context pollution

When a plan is detected, the extension asks:

- `Yes, implement this plan` - switches out of plan mode and sends `Implement the plan.`
- `No, stay in Plan mode` - keeps planning mode active

## Notes

- This extension does not modify pi core.
- It focuses on Codex plan-mode semantics, not byte-for-byte protocol parity.

