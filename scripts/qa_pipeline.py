"""Automated 4-role QA pipeline for NagarSetu batches using run_workflow primitives.

Usage via run_workflow tool:
  run_workflow(
      ScriptPath="c:/Users/sansk/OneDrive/Documents/appproject/scripts/qa_pipeline.py",
      Description="Run QA pipeline for Batch X",
      Args={
          "batch_name": "Batch 2",
          "tasks": ["Fix ...", "Improve ..."],
          "url": "http://localhost:8000",
          "max_rounds": 3,
      },
  )
"""

import json


CODER_SCHEMA = {
    "type": "object",
    "properties": {
        "status": {"type": "string", "enum": ["DONE", "BLOCKED"]},
        "changed_files": {"type": "array", "items": {"type": "string"}},
        "summary": {"type": "string"},
        "verification": {"type": "string"},
        "blockers": {"type": "string"},
    },
    "required": ["status", "changed_files", "summary", "verification"],
}

REVIEWER_SCHEMA = {
    "type": "object",
    "properties": {
        "verdict": {"type": "string", "enum": ["PASS", "FAIL"]},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "item": {"type": "string"},
                    "status": {"type": "string", "enum": ["PASS", "FAIL"]},
                    "notes": {"type": "string"},
                },
                "required": ["item", "status", "notes"],
            },
        },
        "findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "file_line": {"type": "string"},
                    "severity": {"type": "string", "enum": ["Blocker", "Major", "Minor", "Nit"]},
                    "issue": {"type": "string"},
                    "suggested_fix": {"type": "string"},
                },
                "required": ["file_line", "severity", "issue", "suggested_fix"],
            },
        },
        "needs_debugger": {"type": "boolean"},
        "summary": {"type": "string"},
    },
    "required": ["verdict", "items", "findings", "needs_debugger", "summary"],
}

BROWSER_QA_SCHEMA = {
    "type": "object",
    "properties": {
        "verdict": {"type": "string", "enum": ["PASS", "FAIL", "BLOCKED"]},
        "checks": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "viewport": {"type": "string", "enum": ["desktop", "mobile", "both"]},
                    "status": {"type": "string", "enum": ["PASS", "FAIL", "BLOCKED"]},
                    "notes": {"type": "string"},
                },
                "required": ["name", "viewport", "status", "notes"],
            },
        },
        "console_errors": {"type": "array", "items": {"type": "string"}},
        "repro_steps": {"type": "array", "items": {"type": "string"}},
        "needs_debugger": {"type": "boolean"},
        "summary": {"type": "string"},
    },
    "required": ["verdict", "checks", "console_errors", "repro_steps", "needs_debugger", "summary"],
}

DEBUGGER_SCHEMA = {
    "type": "object",
    "properties": {
        "root_cause": {"type": "string"},
        "evidence": {"type": "string"},
        "affected_files": {"type": "array", "items": {"type": "string"}},
        "recommended_fix": {"type": "string"},
        "summary": {"type": "string"},
    },
    "required": ["root_cause", "evidence", "affected_files", "recommended_fix", "summary"],
}


def _needs_debugger_investigation(review_res, qa_res):
    if review_res.get("verdict") == "FAIL" and review_res.get("needs_debugger"):
        return True
    if qa_res.get("verdict") == "FAIL" and qa_res.get("needs_debugger"):
        return True
    unclear_markers = ("intermittent", "unclear", "non-obvious", "race", "unknown", "cannot reproduce")
    for text in (review_res.get("summary", ""), qa_res.get("summary", "")):
        low = text.lower()
        if any(marker in low for marker in unclear_markers):
            if review_res.get("verdict") == "FAIL" or qa_res.get("verdict") == "FAIL":
                return True
    return False


async def run_qa_pipeline(scope):
    batch_name = str(args.get("batch_name", "Batch")).strip() or "Batch"
    tasks = args.get("tasks") or []
    if not isinstance(tasks, list) or not tasks:
        raise ValueError("args['tasks'] must be a non-empty list of task strings.")
    url = str(args.get("url", "http://localhost:8000")).strip() or "http://localhost:8000"

    raw_max_rounds = int(args.get("max_rounds", 3))
    max_rounds = max(1, min(3, raw_max_rounds))

    workspace_root = WORKSPACES[0] if WORKSPACES else "."
    task_bullets = "\n".join(f"- {t}" for t in tasks)

    log(f"Starting QA pipeline for {batch_name} ({len(tasks)} task(s), max_rounds={max_rounds}, url={url})")

    round_feedback = ""
    history = []
    final_status = "FAIL"

    for round_num in range(1, max_rounds + 1):
        phase(f"{batch_name} — Round {round_num}/{max_rounds} (Coder)")
        feedback_section = (
            f"\nPrevious round findings to resolve:\n{round_feedback}\n"
            if round_feedback
            else ""
        )
        coder_prompt = f"""Coder — {batch_name} Round {round_num}
Repository: {workspace_root}
You own all file edits. Make minimal, focused diffs preserving existing architecture and style.

Batch tasks:
{task_bullets}
{feedback_section}
Before finishing:
1. Run syntax/static/JSON/import checks on every edited file.
2. Verify {url} serves updated files with HTTP 200 OK (do not kill/restart an existing server; if sandbox blocks localhost, run an ephemeral Python HTTP server check inside the same command).
3. Do NOT claim live browser rendering — Browser QA verifies that separately.
"""
        coder_res = await agent(
            coder_prompt,
            schema=CODER_SCHEMA,
            role=f"Coder R{round_num} ({batch_name})",
        )
        log(f"Round {round_num} Coder: {coder_res['status']} — {coder_res['summary']}")
        if coder_res["status"] == "BLOCKED":
            history.append({"round": round_num, "coder": coder_res})
            final_status = "BLOCKED"
            break

        phase(f"{batch_name} — Round {round_num}/{max_rounds} (Reviewer + Browser QA)")
        changed_files_str = ", ".join(coder_res.get("changed_files") or []) or "(inspect git diff / recent edits)"

        reviewer_prompt = f"""Reviewer (READ-ONLY) — {batch_name} Round {round_num}
Repository: {workspace_root}
Never edit any file. Audit the diff for:
{task_bullets}

Coder reported changed files: {changed_files_str}
Coder summary: {coder_res['summary']}
Coder verification: {coder_res['verification']}

Check:
1. Correctness against every task requirement.
2. Edge cases, null/NaN handling, race conditions, error/empty states.
3. Security (XSS via escapeHtml/safeUrl) and accessibility (ARIA, keyboard focus, labels, contrast).
4. Set verdict=FAIL if any Blocker or Major finding exists.
5. Set needs_debugger=true only if a failure has an unclear or non-obvious root cause requiring runtime investigation.
"""

        browser_qa_prompt = f"""Browser QA (READ-ONLY) — {batch_name} Round {round_num}
Target URL: {url}
Never edit any file. Delegate live browser verification to your browser subagent (TypeName="browser", Model="flash") without probing localhost with curl first.

Test BOTH desktop (1280x800) AND mobile (390x844) viewports:
1. Initial load & console errors (reload fresh / bypass stale cache if needed).
2. Search flow (city name search, quick city chip, radius change, rapid back-to-back searches).
3. PIN code lookup (e.g. 110001 / 226001) and approximate India Post ordering.
4. Category pills & count consistency.
5. Map pins & active pin highlight (list click & map click).
6. Detail drawer open/actions/close (button & Escape).
7. Dark mode toggle & contrast/tile switching.
8. Mobile List View -> tap card -> close drawer -> switch to Map View (no blank/0x0 clipped tiles).

Batch tasks to verify specifically:
{task_bullets}

Set verdict=BLOCKED if {url} is unreachable.
Set needs_debugger=true only if a failure is intermittent or has an unclear root cause.
"""

        qa_specs = [
            {
                "prompt": reviewer_prompt,
                "schema": REVIEWER_SCHEMA,
                "role": f"Reviewer R{round_num} ({batch_name})",
            },
            {
                "prompt": browser_qa_prompt,
                "schema": BROWSER_QA_SCHEMA,
                "role": f"Browser QA R{round_num} ({batch_name})",
            },
        ]
        review_res, qa_res = await parallel(
            qa_specs,
            lambda spec: agent(spec["prompt"], schema=spec["schema"], role=spec["role"]),
        )
        log(f"Round {round_num} Reviewer: {review_res['verdict']} — {review_res['summary']}")
        log(f"Round {round_num} Browser QA: {qa_res['verdict']} — {qa_res['summary']}")

        round_record = {
            "round": round_num,
            "coder": coder_res,
            "reviewer": review_res,
            "browser_qa": qa_res,
            "debugger": None,
        }

        if review_res["verdict"] == "PASS" and qa_res["verdict"] == "PASS":
            history.append(round_record)
            final_status = "PASS"
            log(f"PASSED in round {round_num}! Tokens used: {tokens_used(scope)['total_tokens']}")
            break

        if qa_res["verdict"] == "BLOCKED" and review_res["verdict"] == "PASS":
            history.append(round_record)
            final_status = "BLOCKED"
            log("Browser QA is BLOCKED; stopping pipeline.")
            break

        debugger_res = None
        if round_num < max_rounds and _needs_debugger_investigation(review_res, qa_res):
            phase(f"{batch_name} — Round {round_num}/{max_rounds} (Debugger)")
            debugger_prompt = f"""Debugger (READ-ONLY) — {batch_name} Round {round_num}
Repository: {workspace_root}
Target URL: {url}
Never edit any file. Investigate the unclear/non-obvious failure(s) below and identify the exact root cause and recommended fix.

Reviewer report:
{json.dumps(review_res, indent=2)}

Browser QA report:
{json.dumps(qa_res, indent=2)}
"""
            debugger_res = await agent(
                debugger_prompt,
                schema=DEBUGGER_SCHEMA,
                role=f"Debugger R{round_num} ({batch_name})",
            )
            round_record["debugger"] = debugger_res
            log(f"Round {round_num} Debugger: {debugger_res['summary']}")

        history.append(round_record)

        feedback_parts = [
            f"Reviewer ({review_res['verdict']}):\n{json.dumps(review_res, indent=2)}",
            f"Browser QA ({qa_res['verdict']}):\n{json.dumps(qa_res, indent=2)}",
        ]
        if debugger_res:
            feedback_parts.append(f"Debugger root-cause analysis:\n{json.dumps(debugger_res, indent=2)}")
        round_feedback = "\n\n".join(feedback_parts)

    phase(f"{batch_name} — Summary")
    spent = tokens_used(scope)
    summary = {
        "batch_name": batch_name,
        "status": final_status,
        "rounds_run": len(history),
        "max_rounds": max_rounds,
        "tokens_used": spent,
        "history": history,
    }
    log(
        f"Pipeline finished: {final_status} after {len(history)}/{max_rounds} round(s), "
        f"total_tokens={spent['total_tokens']}"
    )
    return summary


try:
    pipeline_result = await with_budget(
        run_qa_pipeline,
        max_tokens=2_000_000,
        max_agents=15,
        max_seconds=2400,
    )
except BudgetExceeded as e:
    log("QA pipeline stopped by budget:", e)
    raise

pipeline_result
