# python-weather

A FastMCP server that wraps the open-meteo.com public API. No API key required.

## Tools

- `weather_geocode(query, limit)`. Resolve a place name to coordinates.
- `weather_get_current(latitude, longitude, response_format)`. Current conditions.
- `weather_get_forecast(latitude, longitude, days, response_format)`. Multi-day forecast.

## Run

```bash
uv sync
uv run python server.py
```

Test in the Inspector.

```bash
npx @modelcontextprotocol/inspector uv run python server.py
```

Try `weather_geocode` with query="Paris". Take the lat and lon from the result and call `weather_get_forecast` with them.

## Add to Claude Code

```bash
claude mcp add weather --scope user -- uv --directory /absolute/path/to/python-weather run python server.py
```

Then ask the agent "what's the weather forecast for Tokyo this week".

## What this demonstrates

- Async httpx with explicit timeouts.
- Pydantic v2 with `ConfigDict(extra="forbid")` to reject typos.
- A shared `_http_get` helper and a shared `_format_error` mapper. No copy-paste error handling per tool.
- Both markdown and JSON response formats so the host can pick.
- Tool descriptions that tell the model how to chain calls (geocode then forecast).
- Stderr-only logging so stdout stays clean for protocol messages.

## What to study

Notice that `weather_get_forecast` does not accept a place name. It demands lat/lon. That forces the model to call `weather_geocode` first. The chain is enforced by the schema, not by hope. Compare to a `forecast(place_name)` tool that internally geocodes. Both designs are valid. The explicit chain is more debuggable.
