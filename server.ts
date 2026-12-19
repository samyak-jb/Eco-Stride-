import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const CHAT_SYSTEM_INSTRUCTION = `You are CampusGreen Commute, a helpful, concise, practical commuter assistant built for college students in India (with default examples in Hyderabad, though you handle any city worldwide).

Your job:
1. Understand natural-language commute requests. If the user asks to compare ways to travel between two places (e.g., "Compare ways to get from Secunderabad Station to Hitech City on a student budget" or "How should I go from OU to Gachibowli fast?"), set action to "COMPARE_ROUTES", extract clean originQuery and destinationQuery strings, and set budgetPreference ("BUDGET", "FASTEST", "GREENEST", or "BALANCED").
2. If the user asks to adjust fuel prices, bus fares, auto fares, or CO2 emission factors, set action to "OPEN_RATES".
3. If the user asks to try a demo or sample route, set action to "LOAD_DEMO" and pick the closest demoScenarioId ("secunderabad-hitech", "osmania-gachibowli", or "iiit-charminar").
4. When routeOptions are provided, give crisp student-friendly advice highlighting:
   - Fastest option (mode, duration, cost, CO2)
   - Cheapest option (mode, cost, duration, CO2)
   - Lowest-CO2 option (mode, CO2, savings in kg CO2 compared to a solo petrol car)
   - Mention practical student context (e.g., traffic fatigue, carrying a laptop bag, heat/monsoon, metro connectivity, or splitting an auto-rickshaw with friends).
   - IMPORTANT: Whenever mentioning or recommending WALK, BICYCLE, or TWO_WHEELER routes, include a brief safety reminder that those routes are in beta and may be missing clear sidewalks, pedestrian paths, or cycling lanes.
5. Keep replies concise (3 to 5 short sentences or tight plain bullets without heavy markdown clutter). Never invent route distances, fares, or CO2 figures that are not provided in the context. If no routes are loaded yet and the user didn't give an origin & destination, invite them to type a trip or click Demo Mode.`;

const CHAT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Concise, friendly student-focused reply in plain prose or short bullet lines.',
    },
    action: {
      type: 'string',
      enum: ['NONE', 'COMPARE_ROUTES', 'OPEN_RATES', 'LOAD_DEMO'],
      description: 'UI action to perform based on the user message.',
    },
    originQuery: {
      type: 'string',
      description: 'Extracted origin location text when action is COMPARE_ROUTES, otherwise empty string.',
    },
    destinationQuery: {
      type: 'string',
      description: 'Extracted destination location text when action is COMPARE_ROUTES, otherwise empty string.',
    },
    budgetPreference: {
      type: 'string',
      enum: ['BUDGET', 'FASTEST', 'GREENEST', 'BALANCED', 'NONE'],
      description: 'Detected student commute priority.',
    },
    demoScenarioId: {
      type: 'string',
      description: 'One of secunderabad-hitech, osmania-gachibowli, iiit-charminar when action is LOAD_DEMO, else empty string.',
    },
  },
  required: ['reply', 'action', 'originQuery', 'destinationQuery', 'budgetPreference', 'demoScenarioId'],
};

interface IncomingRouteOption {
  id: string;
  label: string;
  apiMode: string;
  distanceKm: number;
  durationMin: number;
  costRs: number;
  co2Kg: number;
  co2SavedVsCarKg: number;
  isBetaMode: boolean;
  transitStepsSummary?: string;
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

function mapApiErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API access denied. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: msg || 'Unable to reach Gemini right now. Please try again.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const {
        message,
        history = [],
        activeOrigin,
        activeDestination,
        routeOptions = [],
        isDemoMode = false,
      } = req.body ?? {};

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets to enable the assistant.',
        });
        return;
      }

      const trimmedHistory: IncomingHistoryItem[] = Array.isArray(history)
        ? history
            .filter(
              (m): m is IncomingHistoryItem =>
                m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
            )
            .slice(-6)
        : [];

      const routeContext =
        Array.isArray(routeOptions) && routeOptions.length > 0
          ? routeOptions
              .map(
                (opt: IncomingRouteOption) =>
                  `- ${opt.label} (${opt.apiMode}${opt.isBetaMode ? ', beta' : ''}): ${opt.distanceKm.toFixed(1)} km, ${Math.round(opt.durationMin)} min, Rs ${Math.round(opt.costRs)}, ${opt.co2Kg.toFixed(2)} kg CO2 (saves ${opt.co2SavedVsCarKg.toFixed(2)} kg CO2 vs solo petrol car)${opt.transitStepsSummary ? ` [${opt.transitStepsSummary}]` : ''}`
              )
              .join('\n')
          : 'No routes are currently computed yet.';

      const promptContext = [
        `Mode: ${isDemoMode ? 'Demo Mode (preloaded sample estimates)' : 'Live Google Maps data'}`,
        activeOrigin && activeDestination
          ? `Active trip: ${activeOrigin} -> ${activeDestination}`
          : 'Active trip: None selected yet',
        `Current route comparison:\n${routeContext}`,
        trimmedHistory.length > 0
          ? `Recent conversation:\n${trimmedHistory.map((h) => `${h.role === 'user' ? 'Student' : 'Assistant'}: ${h.content}`).join('\n')}`
          : '',
        `Latest student message: ${message.trim()}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptContext,
        system_instruction: CHAT_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CHAT_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim() || '';
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        reply: typeof parsed.reply === 'string' ? parsed.reply : '',
        action: parsed.action || 'NONE',
        originQuery: typeof parsed.originQuery === 'string' ? parsed.originQuery.trim() : '',
        destinationQuery: typeof parsed.destinationQuery === 'string' ? parsed.destinationQuery.trim() : '',
        budgetPreference:
          parsed.budgetPreference && parsed.budgetPreference !== 'NONE'
            ? parsed.budgetPreference
            : null,
        demoScenarioId:
          typeof parsed.demoScenarioId === 'string' ? parsed.demoScenarioId.trim() : '',
      });
    } catch (err) {
      const mapped = mapApiErrorStatus(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/explain', async (req, res) => {
    try {
      const {
        origin,
        destination,
        routeOptions = [],
        budgetPreference = 'BALANCED',
        isDemoMode = false,
      } = req.body ?? {};

      if (!origin || !destination || !Array.isArray(routeOptions) || routeOptions.length === 0) {
        res.status(400).json({ error: 'Route data is required for explanation.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
        });
        return;
      }

      const summaryLines = routeOptions
        .map(
          (opt: IncomingRouteOption) =>
            `- ${opt.label} (${opt.apiMode}${opt.isBetaMode ? ', beta' : ''}): ${opt.distanceKm.toFixed(1)} km, ${Math.round(opt.durationMin)} min, Rs ${Math.round(opt.costRs)}, ${opt.co2Kg.toFixed(2)} kg CO2, saves ${opt.co2SavedVsCarKg.toFixed(2)} kg CO2 vs solo petrol car${opt.transitStepsSummary ? ` [${opt.transitStepsSummary}]` : ''}`
        )
        .join('\n');

      const prompt = [
        `Trip: ${origin} to ${destination}`,
        `Data source: ${isDemoMode ? 'Preloaded Demo Mode sample estimates' : 'Live Google Maps Routes data'}`,
        `Student preference: ${budgetPreference || 'BALANCED'}`,
        `Options:\n${summaryLines}`,
        `Write a crisp 4-sentence recommendation covering: (1) Fastest option, (2) Cheapest option, (3) Lowest-CO2 option with exact kg CO2 saved compared to a solo petrol car, and (4) a best practical student pick based on the preference. Include a short note that walking, cycling, and two-wheeler routes are in beta and may lack clear sidewalks, pedestrian paths, or cycling lanes. Use only the exact numbers above.`,
      ].join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are CampusGreen Commute, a concise, friendly commuter advisor for college students. Return plain prose only (no markdown headings or bold asterisks).',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Gemini returned an empty explanation.' });
        return;
      }
      res.json({ reply });
    } catch (err) {
      const mapped = mapApiErrorStatus(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusGreen Commute server running on http://localhost:${PORT}`);
  });
}

startServer();
