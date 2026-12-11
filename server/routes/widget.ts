import { Hono } from 'hono';
import { widgetData } from '../lib/widget';

export const widgetRoutes = new Hono();

// Polled by the Even Realities App, not by the plugin. Stateless: everything arrives in the query.
widgetRoutes.get('/widget', (c) => c.json(widgetData(new URL(c.req.url).searchParams, Date.now())));
