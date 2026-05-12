# Naming and Discoverability

The model finds tools by name first, description second. If the names are bad, the descriptions don't get read.

## The discovery problem

When a model holds 50 tools in context, it doesn't read all 50 descriptions on every turn. It scans the names, picks 2 or 3 plausible candidates, then reads their descriptions. If your tool's name doesn't read like a candidate, it never gets a fair shot.

Implication. Optimize the name for "would this name appear in a plausible candidate list when the user asks X". Specific, action-oriented, prefix-distinguished.

## The service prefix rule

`{service}_{action}_{resource}`. Always.

Without prefixes, two MCP servers can both expose `list_users` and the model gets confused about which one to call. With prefixes (`slack_list_users`, `github_list_users`), the choice is clear.

The model uses prefixes to filter. When you ask about Slack, it scans for tools starting with `slack_`. Cheap, fast, deterministic.

## Vocabulary discipline

Pick a verb for each kind of action and use it consistently across all tools in your server.

| Action | Verb | Not |
|--------|------|-----|
| Read one | `get_X` | `fetch_X`, `read_X`, `retrieve_X` |
| Read many | `list_X` | `fetch_all_X`, `get_X_collection` |
| Read by query | `search_X` | `query_X`, `find_X`, `lookup_X` |
| Create | `create_X` | `add_X`, `new_X`, `make_X` |
| Modify | `update_X` | `modify_X`, `edit_X`, `patch_X` |
| Remove | `delete_X` | `remove_X`, `destroy_X` |

It doesn't matter which verb you pick as long as you pick one and stick to it.

## Single noun discipline

Use the same noun consistently for the same entity.

Don't ship `list_repositories`, `get_repo`, and `search_repos_by_name`. Pick one. `repository` or `repo`. Use it everywhere. The model learns it once.

## Discoverability through tool list ordering

Many hosts present tools to the model in the order they are registered. Some models weight earlier tools more heavily in their attention. Register the tools you most want the model to use first.

Order roughly by importance. Top 3 to 5 tools first. Less commonly used tools later. Admin and destructive tools last.

## Descriptions for the second pass

Once the model has 2 or 3 candidate names, it reads their descriptions. The description should answer.

**What does this tool do exactly**. One sentence, plain English.

**What are the inputs**. With examples.

**What does it return**. With shape.

**When to use it**. Concrete scenarios.

**When NOT to use it**. Pointers to better alternatives.

The "do not use" guidance is uniquely valuable. It steers the model away from the tool in cases where it superficially fits but is actually wrong. Most descriptions skip this. Don't.

## Annotations as discoverability hints

The hint annotations are not just for permissions. They also help the model reason about consequences.

```typescript
annotations: {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true
}
```

A model can pick `read_X` over `update_X` when it only needs information. Accurate annotations support that. Lying on annotations (claiming destructiveHint: false for a tool that deletes) breaks the host's permission model and confuses the model.

## Resources and prompts also have discoverability

The same principles apply.

**Resource URIs**. `wiki://onboarding/security` is clearer than `docs/12345`. Names in URIs help users (who pick resources) and help hosts surface them.

**Prompt names**. Same conventions as tool names. `review_diff`, `summarize_meeting`. Slash command in the host UI.

## Final test

Print your tool list as just names. Without descriptions, can a developer guess what each tool does. If not, the names are too vague. The model is no better than a developer at guessing.

## What to read next

`03-context-management.md`.
