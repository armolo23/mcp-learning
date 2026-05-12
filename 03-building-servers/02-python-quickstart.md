# Python Quickstart

Build a working FastMCP server from scratch in 10 minutes. We will use the same pattern as `05-examples/python-hello/` but with more commentary so you understand each line.

## The shape

A FastMCP server is one Python file. The pattern is.

1. Import FastMCP.
2. Initialize a server with a name.
3. Define Pydantic models for tool inputs.
4. Register tools with the `@mcp.tool` decorator.
5. Call `mcp.run()` to start.

## Hello server

```python
#!/usr/bin/env python3
"""A minimal MCP server with one tool."""

from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel, Field

mcp = FastMCP("hello_mcp")


class GreetInput(BaseModel):
    """Input for the greet tool."""
    name: str = Field(..., description="The person to greet", min_length=1, max_length=100)


@mcp.tool(
    name="hello_greet",
    annotations={
        "title": "Greet a person",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False
    }
)
async def hello_greet(params: GreetInput) -> str:
    """Return a greeting for the given name.

    Args:
        params (GreetInput): Validated input containing the name.

    Returns:
        str: A friendly greeting message.

    Examples:
        - Use when the user asks to greet someone.
        - Don't use when generating a formal letter.
    """
    return f"Hello, {params.name}. Welcome to MCP."


if __name__ == "__main__":
    mcp.run()
```

Save as `server.py`. Run with.

```bash
uv run python server.py
```

You won't see any output. That is correct. stdio servers wait silently for input. Hit ctrl-C to stop.

Test with the Inspector.

```bash
npx @modelcontextprotocol/inspector uv run python server.py
```

The Inspector opens, you see the tool, you call it with `{"name": "Armon"}`, you get `"Hello, Armon. Welcome to MCP."` back.

## Now make it do something real

Tools are most useful when they wrap external systems. Add a tool that fetches data over HTTP.

```python
import httpx
from typing import Optional

class GetForecastInput(BaseModel):
    """Input for the forecast tool."""
    latitude: float = Field(..., description="Latitude in decimal degrees", ge=-90, le=90)
    longitude: float = Field(..., description="Longitude in decimal degrees", ge=-180, le=180)


@mcp.tool(
    name="weather_get_forecast",
    annotations={
        "title": "Get weather forecast",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": True
    }
)
async def weather_get_forecast(params: GetForecastInput) -> str:
    """Fetch a 7-day forecast for the given coordinates.

    Uses the open-meteo.com public API. No API key required.
    """
    url = "https://api.open-meteo.com/v1/forecast"
    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            resp = await client.get(url, params={
                "latitude": params.latitude,
                "longitude": params.longitude,
                "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum",
                "timezone": "auto"
            })
            resp.raise_for_status()
            data = resp.json()
        except httpx.HTTPStatusError as e:
            return f"Error. Forecast API returned status {e.response.status_code}."
        except httpx.TimeoutException:
            return "Error. Forecast API timed out. Try again."

    daily = data["daily"]
    lines = [f"# 7-Day Forecast ({params.latitude}, {params.longitude})", ""]
    for i, date in enumerate(daily["time"]):
        lines.append(f"## {date}")
        lines.append(f"- High: {daily['temperature_2m_max'][i]}°C")
        lines.append(f"- Low: {daily['temperature_2m_min'][i]}°C")
        lines.append(f"- Precipitation: {daily['precipitation_sum'][i]} mm")
        lines.append("")
    return "\n".join(lines)
```

Now you have an async tool that calls a real API, validates inputs with Pydantic, handles errors with specific exception types, and returns formatted markdown.

## Patterns to internalize

**Pydantic models for every tool input**. Never accept raw kwargs. Pydantic does all the validation for you, and the schema goes straight into the MCP tool definition automatically.

**Annotations**. Set all four hints on every tool. They guide host permissions.

**Service prefix in tool names**. `weather_get_forecast` not `get_forecast`. Avoids collisions with other servers.

**Async everywhere**. Any I/O (HTTP, files, DB) should be async. FastMCP runs your tools in an asyncio loop. Blocking calls will stall the whole server.

**Specific exception types**. `httpx.HTTPStatusError` and `httpx.TimeoutException`, not bare `Exception`. Lets you return targeted error messages.

**Docstrings tell the model how to use the tool**. The docstring becomes the tool description. Write it for the model, not for human developers. Include examples of when to use and when not to.

## Adding logging

Never log to stdout in a stdio server. Use stderr.

```python
import sys
import logging

logging.basicConfig(level=logging.INFO, stream=sys.stderr,
                    format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

# In a tool
log.info(f"Fetching forecast for {params.latitude}, {params.longitude}")
```

## Where to go next

`04-tool-design.md` for principles. `06-auth-patterns.md` for handling API keys and OAuth. `08-testing.md` for unit and integration tests. Or jump to `05-examples/python-weather/` to see a complete project laid out properly.
