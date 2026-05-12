# Evaluations

Evals are how you know your server is actually useful. They are also how you catch regressions when you change a tool description or add a new tool.

## Why evals matter for MCP

Most testing for software answers "does the code do what I wrote it to do". Evals answer "does the model use the tools correctly to accomplish a user task".

These are different. A tool can pass every unit test and still confuse the model. The model might pick the wrong tool, pass the wrong arguments, or misinterpret the result. Unit tests don't catch this. Evals do.

## What a good eval looks like

The pattern from the mcp-builder skill.

1. A question in plain English.
2. A known correct answer.
3. The model has access to your server's read-only tools.
4. The harness runs the question through the model and checks the answer.

Example. For a calendar MCP.

```xml
<qa_pair>
  <question>How many meetings did I have on May 5, 2026 that included someone from the
sales team. The sales team is anyone whose email ends in @sales.acme.com.</question>
  <answer>3</answer>
</qa_pair>
```

To answer, the model has to call `list_events(date="2026-05-05")`, then for each event call `get_event_attendees(event_id)`, then filter by email domain, then count. Multiple tools, multiple calls, real reasoning.

## Six rules for eval questions

From the mcp-builder skill, applied.

**Independent**. Each question stands alone. Don't write "in the previous question, you found X. Now use X to..." That makes ordering matter and breaks parallelization.

**Read-only**. Evals should never mutate state. Pin the tools to read-only ones during eval runs.

**Complex enough to require multiple tool calls**. A question answerable by one call doesn't test much. Pick questions where the model has to find data, filter it, and synthesize.

**Realistic**. Based on something a real user would ask. Not "count the letter Z in field foo of record 12345".

**Verifiable**. A single correct answer that string-compares cleanly. Numbers, IDs, names. Not "describe the customer", that needs a human grader.

**Stable**. The answer doesn't change over time. If your eval queries "today's date" or "current weather", the answer is non-deterministic. Pin to historical dates.

## Process for writing evals

1. **Inspect your tools**. List them, read their descriptions, understand what each returns.

2. **Explore the data**. Use read-only tools to find interesting patterns, edge cases, intersections.

3. **Generate questions**. Write 10 to 20 candidate questions. Aim for variety in complexity and tool combinations.

4. **Solve each question yourself**. Use the same tools, see if the answer comes out. If you can't easily solve it, the model won't either, and maybe your tools are missing something. If you can solve it in one tool call, the question is too easy.

5. **Save as XML**. The format the mcp-builder skill expects.

```xml
<evaluation>
  <qa_pair>
    <question>...</question>
    <answer>...</answer>
  </qa_pair>
  ...
</evaluation>
```

## Running evals

A simple harness in pseudocode.

```python
for qa in evals:
    conversation = [{"role": "user", "content": qa.question}]
    while True:
        response = call_model(conversation, tools=available_tools)
        if response.has_tool_calls:
            for tc in response.tool_calls:
                result = await call_mcp_tool(tc.name, tc.args)
                conversation.append({"role": "tool", "content": result})
            conversation.append({"role": "assistant", "content": response.text})
        else:
            actual = response.text
            break
    is_correct = check_answer(actual, qa.answer)
    print(f"{qa.question} ... {'PASS' if is_correct else 'FAIL'}")
```

`check_answer` can be exact string match, fuzzy match, numeric tolerance, or a separate LLM call as a judge.

## What evals catch that other tests miss

**Bad tool descriptions**. The model picks the wrong tool. Sharpen the description, re-run, see if it improves.

**Missing tools**. The model can't answer a question because no tool exposes the needed data. Add a tool.

**Schema friction**. The model passes arguments in the wrong shape. Tighten the schema or add examples to field descriptions.

**Pagination bugs**. The model fetches 20 items and concludes there are only 20 total because `has_more` isn't being set right.

**Result format issues**. The model reads back results incorrectly because the format is ambiguous.

## Iterating on evals

When an eval fails, ask why.

**Did the model pick wrong tools**. Description issue.

**Did it pass wrong arguments**. Schema or description issue.

**Did the right tools return wrong data**. Server bug.

**Did the model misinterpret correct data**. Output format issue.

Each failure mode points to a different fix. Triage by re-reading the trace.

## How many evals

Start with 10. They will reveal more issues than you expect. Once those pass at 90% plus, write 10 more covering different scenarios. Aim for 30 to 50 evals for a mature server.

Run them on every PR. Failed evals are bugs.

## Eval-driven development

A pattern that works. Before you build a tool, write three evals that exercise it. Implement the tool. Run the evals. Iterate until they pass. You end up with sharper tool design because you started from how the tool will actually be used.

## What to read next

That's the best practices section. Move to `05-examples/` for code, or `06-reference/` for glossary and links.
