import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { widgetRoutes } from './routes/widget';

const app = new Hono();

app.use('*', cors({ origin: '*', allowMethods: ['GET'] }));
app.use('*', async (c, next) => {
	await next();
	c.res.headers.set('Cache-Control', 'no-store');
});
app.route('/', widgetRoutes);

export default app;
