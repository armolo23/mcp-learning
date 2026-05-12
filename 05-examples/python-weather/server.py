#!/usr/bin/env python3
"""
weather_mcp. A FastMCP server that wraps the open-meteo.com public API.

No API key required. The Open-Meteo API is free for non-commercial use.

Tools.
- weather_get_forecast. 7-day forecast for a lat/lon.
- weather_geocode. Look up coordinates for a place name.
- weather_get_current. Current conditions at a lat/lon.

Patterns demonstrated.
- Async httpx with timeout
- Pydantic input validation with constraints
- Shared API client and error mapper
- Markdown and JSON response formats
- Detailed docstrings with examples
"""

from __future__ import annotations

import sys
import json
import logging
from enum import Enum
from typing import Optional, Any

import httpx
from pydantic import BaseModel, Field, ConfigDict
from mcp.server.fastmcp import FastMCP

# Stderr-only logging.
logging.basicConfig(
    level=logging.INFO,
    stream=sys.stderr,
    format="%(asctime)s %(levelname)s %(message)s",
)
log = logging.getLogger("weather_mcp")

mcp = FastMCP("weather_mcp")

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
REQUEST_TIMEOUT = 15.0


class ResponseFormat(str, Enum):
    MARKDOWN = "markdown"
    JSON = "json"


# Pydantic models


class ForecastInput(BaseModel):
    """Input for weather_get_forecast."""

    model_config = ConfigDict(extra="forbid")

    latitude: float = Field(
        ...,
        description="Latitude in decimal degrees, e.g. 37.7749 for San Francisco",
        ge=-90,
        le=90,
    )
    longitude: float = Field(
        ...,
        description="Longitude in decimal degrees, e.g. -122.4194 for San Francisco",
        ge=-180,
        le=180,
    )
    days: int = Field(
        default=7,
        description="Number of forecast days, 1 to 16",
        ge=1,
        le=16,
    )
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="'markdown' for human-readable or 'json' for machine-readable",
    )


class GeocodeInput(BaseModel):
    """Input for weather_geocode."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    query: str = Field(
        ...,
        description="Place name to look up, e.g. 'Paris', 'New York', 'Tokyo, Japan'",
        min_length=1,
        max_length=200,
    )
    limit: int = Field(
        default=5,
        description="Maximum number of results to return",
        ge=1,
        le=20,
    )


class CurrentInput(BaseModel):
    """Input for weather_get_current."""

    model_config = ConfigDict(extra="forbid")

    latitude: float = Field(..., ge=-90, le=90, description="Latitude in decimal degrees")
    longitude: float = Field(..., ge=-180, le=180, description="Longitude in decimal degrees")
    response_format: ResponseFormat = Field(
        default=ResponseFormat.MARKDOWN,
        description="'markdown' or 'json'",
    )


# Shared helpers


async def _http_get(url: str, params: dict) -> dict:
    """Single async HTTP GET with timeout. Raises httpx exceptions."""
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.get(url, params=params)
        resp.raise_for_status()
        return resp.json()


def _format_error(e: Exception) -> str:
    """Map common exceptions to actionable text errors."""
    if isinstance(e, httpx.HTTPStatusError):
        status = e.response.status_code
        if status == 400:
            return "Error. The weather API rejected the request. Check that latitude and longitude are valid numbers."
        if status == 429:
            return "Error. The weather API rate limit was exceeded. Wait a minute and try again."
        if 500 <= status < 600:
            return f"Error. The weather API is having problems (status {status}). Retry in a few seconds."
        return f"Error. Weather API returned status {status}."
    if isinstance(e, httpx.TimeoutException):
        return f"Error. The weather API did not respond within {REQUEST_TIMEOUT} seconds. Try again."
    if isinstance(e, httpx.RequestError):
        return f"Error. Could not reach the weather API. Check internet connectivity. ({type(e).__name__})"
    return f"Error. Unexpected failure. ({type(e).__name__})"


def _forecast_markdown(lat: float, lon: float, daily: dict[str, Any], days: int) -> str:
    """Render a forecast response as markdown."""
    lines = [f"# {days}-Day Forecast", f"Coordinates. {lat}, {lon}", ""]
    for i in range(min(days, len(daily["time"]))):
        date = daily["time"][i]
        hi = daily["temperature_2m_max"][i]
        lo = daily["temperature_2m_min"][i]
        precip = daily["precipitation_sum"][i]
        lines.append(f"## {date}")
        lines.append(f"- High. {hi}°C")
        lines.append(f"- Low. {lo}°C")
        lines.append(f"- Precipitation. {precip} mm")
        lines.append("")
    return "\n".join(lines).rstrip()


# Tools


@mcp.tool(
    name="weather_get_forecast",
    annotations={
        "title": "Get weather forecast",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": True,
    },
)
async def weather_get_forecast(params: ForecastInput) -> str:
    """Fetch a multi-day weather forecast for given coordinates.

    Returns daily high, low, and precipitation. Uses the open-meteo.com public API.
    Requires no API key.

    Args:
        params (ForecastInput).
            - latitude (float). -90 to 90.
            - longitude (float). -180 to 180.
            - days (int). 1 to 16. Default 7.
            - response_format. 'markdown' (default) or 'json'.

    Returns:
        str. Markdown-formatted forecast or JSON string depending on response_format.

    Examples:
        - "What is the forecast for San Francisco" -> first call weather_geocode to get
          coordinates, then this tool with those coordinates.
        - "Show me a 14-day forecast for Tokyo" -> geocode then call with days=14.

    Errors:
        - Returns "Error. ..." text on API failures. Does not throw.
    """
    log.info(f"forecast lat={params.latitude} lon={params.longitude} days={params.days}")
    try:
        data = await _http_get(
            FORECAST_URL,
            {
                "latitude": params.latitude,
                "longitude": params.longitude,
                "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum",
                "timezone": "auto",
                "forecast_days": params.days,
            },
        )
    except Exception as e:
        log.warning(f"forecast failed. {e}")
        return _format_error(e)

    if params.response_format == ResponseFormat.JSON:
        return json.dumps(data, indent=2)
    return _forecast_markdown(params.latitude, params.longitude, data["daily"], params.days)


@mcp.tool(
    name="weather_geocode",
    annotations={
        "title": "Geocode a place name",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": True,
    },
)
async def weather_geocode(params: GeocodeInput) -> str:
    """Look up coordinates and metadata for a place name.

    Use this before calling weather_get_forecast or weather_get_current when the user
    gives a place name rather than coordinates.

    Args:
        params (GeocodeInput).
            - query (string). Place name like 'Paris' or 'Tokyo, Japan'.
            - limit (int). 1 to 20. Default 5.

    Returns:
        str. Markdown table of results with name, country, latitude, longitude.

    Examples:
        - "Forecast for Paris" -> call this with query='Paris', take the first result's
          lat/lon, then call weather_get_forecast.
    """
    log.info(f"geocode query={params.query} limit={params.limit}")
    try:
        data = await _http_get(GEOCODE_URL, {"name": params.query, "count": params.limit})
    except Exception as e:
        log.warning(f"geocode failed. {e}")
        return _format_error(e)

    results = data.get("results") or []
    if not results:
        return f"No matches for '{params.query}'. Check the spelling or try a more specific name."

    lines = [f"# Geocoding results for '{params.query}'", ""]
    lines.append("| Name | Country | Lat | Lon |")
    lines.append("|------|---------|-----|-----|")
    for r in results:
        lines.append(
            f"| {r.get('name', '?')} | {r.get('country', '?')} "
            f"| {r.get('latitude')} | {r.get('longitude')} |"
        )
    return "\n".join(lines)


@mcp.tool(
    name="weather_get_current",
    annotations={
        "title": "Get current conditions",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": True,
    },
)
async def weather_get_current(params: CurrentInput) -> str:
    """Fetch current weather conditions for given coordinates.

    Args:
        params (CurrentInput).
            - latitude (float).
            - longitude (float).
            - response_format. 'markdown' (default) or 'json'.

    Returns:
        str. Current temperature, wind, and precipitation.
    """
    log.info(f"current lat={params.latitude} lon={params.longitude}")
    try:
        data = await _http_get(
            FORECAST_URL,
            {
                "latitude": params.latitude,
                "longitude": params.longitude,
                "current": "temperature_2m,wind_speed_10m,precipitation",
                "timezone": "auto",
            },
        )
    except Exception as e:
        log.warning(f"current failed. {e}")
        return _format_error(e)

    if params.response_format == ResponseFormat.JSON:
        return json.dumps(data, indent=2)

    cur = data.get("current") or {}
    return (
        f"# Current conditions at {params.latitude}, {params.longitude}\n\n"
        f"- Temperature. {cur.get('temperature_2m', '?')}°C\n"
        f"- Wind speed. {cur.get('wind_speed_10m', '?')} km/h\n"
        f"- Precipitation. {cur.get('precipitation', '?')} mm"
    )


def main() -> None:
    log.info("weather_mcp starting")
    mcp.run()


if __name__ == "__main__":
    main()
