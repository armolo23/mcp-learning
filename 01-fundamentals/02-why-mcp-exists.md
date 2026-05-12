# Why MCP Exists

## The N times M problem

Before MCP, integrating language models with external systems was an N times M problem. N models or model apps, M external systems, and N times M custom integrations. Anthropic alone could not write every possible integration, and every model vendor doing the same in parallel was wasteful.

MCP collapses this to N plus M. Each host implements MCP once. Each tool provider implements MCP once. They compose.

## What changed in agent workflows

Early LLM apps treated the model as a pure text-in text-out function. Then function calling arrived, and models could request that the app run a function and return the result. That worked for one app at a time, but every app had its own function-calling shape, its own auth flow, its own way of registering tools.

Agent workflows pushed harder. Agents loop. They call tools, observe results, decide what to do next, possibly call more tools. Agents need to discover what tools are available, understand what each does, and chain calls reliably. They need streaming progress for long operations, they need pagination for large result sets, and they need consistent error semantics so they can recover.

A standard protocol makes those patterns reusable. The model client knows what to expect because the protocol defines it.

## The portability argument

If you build a smart agent on top of Claude using MCP, and tomorrow you want to test it on a different model or in a different host, your tools come along for the ride. The MCP server does not change. Only the host changes.

This matters for organizations. A company that wants to standardize on a set of internal tools (their CRM, their issue tracker, their internal docs) can wrap each one as an MCP server and let every team pick whatever host they prefer.

## The 2026 evolution

MCP started as a stdio-only local protocol in late 2024. By 2025 it added Streamable HTTP so servers could live anywhere. The November 2025 spec is the current stable baseline.

The 2026 roadmap is shifting focus. The three big themes.

**Enterprise readiness**. Audit logs, SSO-integrated auth, gateway behavior, config portability. Companies want to ship MCP servers internally with the same controls they apply to any service.

**Async operations**. The current protocol is mostly synchronous. Tool calls block until they return. Long-running operations (training jobs, multi-step pipelines) need first-class async support.

**Extensions framework**. Industry-specific patterns are emerging (healthcare, finance). The protocol is starting to formalize extension namespaces so domains can add specialized primitives without forking the spec.

These changes will land incrementally through working groups rather than as big-bang releases.

## When MCP is the wrong tool

If your tool only ever serves one specific UI in one specific app, MCP adds overhead. Just write the function call directly.

If your communication is between deterministic services with no model in the loop, use REST or gRPC.

MCP is worth it when (a) a model is making the decision to call your tool, and (b) you expect your tool to be useful across more than one host, or you want a stable contract so you can swap hosts later.

## What to read next

`03-architecture.md` for the role-by-role breakdown.
