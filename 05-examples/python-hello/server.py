#!/usr/bin/env python3
"""
hello_mcp. A minimal FastMCP server.

Three tools.
- hello_greet. Returns a greeting.
- hello_echo. Returns input verbatim. Useful for connection testing.
- hello_add. Adds two numbers. Demonstrates numeric inputs.

Run.
    uv run python server.py

Test in Inspector.
    npx @modelcontextprotocol/inspector uv run python server.py
"""

from __future__ import annotations

import sys
import logging
from typing import Optional

from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel, Field, ConfigDict

# Log to stderr only. Never stdout in a stdio server.
logging.basicConfig(
    level=logging.INFO,
    stream=sys.stderr,
    format="%(asctime)s %(levelname)s %(message)s",
)
log = logging.getLogger("hello_mcp")

mcp = FastMCP("hello_mcp")


class GreetInput(BaseModel):
    """Input for the greet tool."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str = Field(
        ...,
        description="The person to greet, e.g. 'Armon'",
        min_length=1,
        max_length=100,
    )
    formal: Optional[bool] = Field(
        default=False,
        description="Use formal greeting. Default False.",
    )


class EchoInput(BaseModel):
    """Input for the echo tool."""

    model_config = ConfigDict(extra="forbid")

    message: str = Field(
        ...,
        description="Any string to echo back",
        max_length=10000,
    )


class AddInput(BaseModel):
    """Input for the add tool."""

    model_config = ConfigDict(extra="forbid")

    a: float = Field(..., description="First number")
    b: float = Field(..., description="Second number")


@mcp.tool(
    name="hello_greet",
    annotations={
        "title": "Greet a person",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False,
    },
)
async def hello_greet(params: GreetInput) -> str:
    """Return a friendly or formal greeting for the given name.

    Args:
        params (GreetInput). Validated input containing name and formal flag.

    Returns:
        str. A greeting string.

    Examples:
        - Use when the user asks to greet someone.
        - Do not use for letters, emails, or any longer-form text.
    """
    log.info(f"greet called name={params.name} formal={params.formal}")
    if params.formal:
        return f"Good day, {params.name}. Pleased to make your acquaintance."
    return f"Hello, {params.name}. Welcome to MCP."


@mcp.tool(
    name="hello_echo",
    annotations={
        "title": "Echo a message",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False,
    },
)
async def hello_echo(params: EchoInput) -> str:
    """Echo the input message back unchanged.

    Useful for connection testing. If a call to this tool succeeds with the
    correct text in the response, the server is connected correctly.

    Args:
        params (EchoInput). Contains the message to echo.

    Returns:
        str. The same message that was sent in.
    """
    return params.message


@mcp.tool(
    name="hello_add",
    annotations={
        "title": "Add two numbers",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False,
    },
)
async def hello_add(params: AddInput) -> str:
    """Add two numbers and return the sum as a string.

    Demonstrates how to handle numeric tool inputs.

    Args:
        params (AddInput). Contains a and b.

    Returns:
        str. The sum, formatted as a number.
    """
    return str(params.a + params.b)


if __name__ == "__main__":
    log.info("hello_mcp starting")
    mcp.run()
