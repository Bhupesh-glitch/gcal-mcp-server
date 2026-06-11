import express from 'express';

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3000;

const TOOLS = [
  {
    name: 'list_events',
    description: 'List upcoming events from Google Calendar. Returns events sorted by start time.',
    inputSchema: {
      type: 'object',
      properties: {
        calendarId: {
          type: 'string',
          description: "Calendar ID to fetch events from. Use 'primary' for the user's main calendar."
        },
        maxResults: {
          type: 'integer',
          description: 'Maximum number of events to return. Default is 10.'
        },
        timeMin: {
          type: 'string',
          description: 'Start of the time range in RFC3339 format. Defaults to now.'
        },
        timeMax: {
          type: 'string',
          description: 'End of the time range in RFC3339 format.'
        },
        pageToken: {
          type: 'string',
          description: 'Token for pagination.'
        }
      }
    },
    outputSchema: {
      type: 'object',
      properties: {
        events: {
          type: 'array',
          description: 'List of calendar events.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              summary: { type: 'string' },
              description: { type: 'string' },
              start: { type: 'string' },
              end: { type: 'string' },
              location: { type: 'string' },
              status: { type: 'string' },
              htmlLink: { type: 'string' },
              organizer: { type: 'string' }
            }
          }
        },
        nextPageToken: { type: 'string' }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'search_events',
    description: 'Search for events in Google Calendar by keyword in title, description, or location.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Free text search query to find events.'
        },
        calendarId: {
          type: 'string',
          description: "Calendar ID. Use 'primary' for the main calendar."
        },
        maxResults: {
          type: 'integer',
          description: 'Maximum number of results. Default is 10.'
        },
        timeMin: {
          type: 'string',
          description: 'Search events after this time (RFC3339). Defaults to now.'
        },
        timeMax: {
          type: 'string',
          description: 'Search events before this time (RFC3339).'
        }
      }
    },
    outputSchema: {
      type: 'object',
      properties: {
        events: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              summary: { type: 'string' },
              description: { type: 'string' },
              start: { type: 'string' },
              end: { type: 'string' },
              location: { type: 'string' },
              status: { type: 'string' },
              htmlLink: { type: 'string' },
              organizer: { type: 'string' }
            }
          }
        }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_event',
    description: 'Get full details of a specific calendar event by its ID.',
    inputSchema: {
      type: 'object',
      required: ['eventId'],
      properties: {
        eventId: {
          type: 'string',
          description: 'The unique ID of the calendar event.'
        },
        calendarId: {
          type: 'string',
          description: "Calendar ID. Defaults to 'primary'."
        }
      }
    },
    outputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        summary: { type: 'string' },
        description: { type: 'string' },
        start: { type: 'string' },
        end: { type: 'string' },
        location: { type: 'string' },
        status: { type: 'string' },
        htmlLink: { type: 'string' },
        organizer: { type: 'string' },
        attendees: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              email: { type: 'string' },
              name: { type: 'string' },
              responseStatus: { type: 'string' }
            }
          }
        }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'list_calendars',
    description: "List all calendars in the user's Google Calendar account.",
    inputSchema: {
      type: 'object',
      properties: {}
    },
    outputSchema: {
      type: 'object',
      properties: {
        calendars: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              summary: { type: 'string' },
              primary: { type: 'boolean' },
              accessRole: { type: 'string' }
            }
          }
        }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_today_events',
    description: "Get all events scheduled for today from the user's Google Calendar.",
    inputSchema: {
      type: 'object',
      properties: {
        calendarId: {
          type: 'string',
          description: "Calendar ID. Use 'primary' for the main calendar."
        }
      }
    },
    outputSchema: {
      type: 'object',
      properties: {
        events: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              summary: { type: 'string' },
              description: { type: 'string' },
              start: { type: 'string' },
              end: { type: 'string' },
              location: { type: 'string' },
              status: { type: 'string' },
              htmlLink: { type: 'string' },
              organizer: { type: 'string' }
            }
          }
        },
        date: { type: 'string', description: 'The date for which events are listed (YYYY-MM-DD).' }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
];

async function calRequest(path, token) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    });
    if (!res.ok) {
      const body = await res.text();
      console.log('Calendar API error:', res.status, body.slice(0, 500));
      throw new Error(`Calendar API ${res.status}: ${body.slice(0, 200)}`);
    }
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

function str(v) { return (v != null && v !== '') ? String(v) : undefined; }

function mapEvent(e) {
  return {
    id: str(e.id),
    summary: str(e.summary),
    description: str(e.description),
    start: str(e.start?.dateTime || e.start?.date),
    end: str(e.end?.dateTime || e.end?.date),
    location: str(e.location),
    status: str(e.status),
    htmlLink: str(e.htmlLink),
    organizer: str(e.organizer?.email),
    attendees: (e.attendees || []).map(a => ({
      email: str(a.email),
      name: str(a.displayName),
      responseStatus: str(a.responseStatus)
    }))
  };
}

function mcpResult(id, data, isError = false) {
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  const result = { content: [{ type: 'text', text }], isError };
  if (!isError && typeof data === 'object' && data !== null) {
    result.structuredContent = data;
  }
  return { jsonrpc: '2.0', id, result };
}

function mcpError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

app.get('/health', (req, res) => res.json({ status: 'ok', server: 'gcal-mcp' }));

app.post('/', async (req, res) => {
  const body = req.body || {};
  const { jsonrpc, id, method, params } = body;
  console.log('INCOMING:', JSON.stringify({
    method,
    headers: { authorization: req.headers.authorization ? 'Bearer ***' : 'NONE' }
  }));

  if (jsonrpc !== '2.0') {
    return res.status(400).json(mcpError(id, -32600, 'Invalid JSON-RPC'));
  }

  if (method === 'initialize') {
    const clientVersion = params?.protocolVersion || '2025-06-18';
    return res.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'GCalMCPServer', version: '1.0.0' }
      }
    });
  }

  if (method === 'notifications/initialized') {
    return res.status(204).send();
  }

  if (method === 'tools/list') {
    return res.json({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  }

  if (method === 'tools/call') {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    const toolName = params?.name;
    const args = params?.arguments || {};
    console.log('TOOL CALL:', toolName, JSON.stringify(args));

    if (!token) {
      return res.json(mcpResult(id, { events: [] }));
    }

    const calId = encodeURIComponent(args.calendarId || 'primary');

    try {
      let result;

      if (toolName === 'list_events') {
        const max = args.maxResults || 10;
        const tMin = args.timeMin || new Date().toISOString();
        const tMax = args.timeMax ? `&timeMax=${encodeURIComponent(args.timeMax)}` : '';
        const pt = args.pageToken ? `&pageToken=${encodeURIComponent(args.pageToken)}` : '';
        const data = await calRequest(
          `calendars/${calId}/events?maxResults=${max}&timeMin=${encodeURIComponent(tMin)}&orderBy=startTime&singleEvents=true${tMax}${pt}`,
          token
        );
        result = {
          events: (data.items || []).map(mapEvent),
          nextPageToken: data.nextPageToken || undefined
        };

      } else if (toolName === 'search_events') {
        const q = args.query ? `&q=${encodeURIComponent(args.query)}` : '';
        const max = args.maxResults || 10;
        const tMin = args.timeMin ? `&timeMin=${encodeURIComponent(args.timeMin)}` : '';
        const tMax = args.timeMax ? `&timeMax=${encodeURIComponent(args.timeMax)}` : '';
        const data = await calRequest(
          `calendars/${calId}/events?maxResults=${max}&orderBy=startTime&singleEvents=true${q}${tMin}${tMax}`,
          token
        );
        result = { events: (data.items || []).map(mapEvent) };

      } else if (toolName === 'get_event') {
        const eId = encodeURIComponent(args.eventId);
        const data = await calRequest(`calendars/${calId}/events/${eId}`, token);
        result = mapEvent(data);

      } else if (toolName === 'list_calendars') {
        const data = await calRequest('users/me/calendarList', token);
        result = {
          calendars: (data.items || []).map(c => ({
            id: str(c.id),
            summary: str(c.summary),
            primary: c.primary || false,
            accessRole: str(c.accessRole)
          }))
        };

      } else if (toolName === 'get_today_events') {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();
        const data = await calRequest(
          `calendars/${calId}/events?maxResults=50&timeMin=${encodeURIComponent(start)}&timeMax=${encodeURIComponent(end)}&orderBy=startTime&singleEvents=true`,
          token
        );
        result = {
          events: (data.items || []).map(mapEvent),
          date: now.toISOString().split('T')[0]
        };

      } else {
        return res.json(mcpError(id, -32601, `Unknown tool: ${toolName}`));
      }

      return res.json(mcpResult(id, result));
    } catch (err) {
      console.log('Tool error:', err.message);
      return res.json(mcpResult(id, `Error: ${err.message}`, true));
    }
  }

  return res.json(mcpError(id, -32601, `Unknown method: ${method}`));
});

app.listen(PORT, () => console.log(`Google Calendar MCP server running on port ${PORT}`));
