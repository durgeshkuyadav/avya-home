const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { testConnection } = require('./config/database');
const authRoutes = require('./routes/auth.routes');
const associateRoutes = require('./routes/associate.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const projectRoutes = require('./routes/project.routes');
const plotRoutes     = require('./routes/plot.routes');
const customerRoutes = require('./routes/customer.routes');

const app = express();

app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET','POST','PUT','DELETE','PATCH'],
  allowedHeaders: ['Content-Type','Authorization'],
}));

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'Avya Home CRM API', time: new Date().toISOString() });
});

app.use('/api/auth',        authRoutes);
app.use('/api/associates',  associateRoutes);
app.use('/api/dashboard',   dashboardRoutes);
app.use('/api/projects',    projectRoutes);
app.use('/api/plots',      plotRoutes);
app.use('/api/customers', customerRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found` });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

const start = async () => {
  await testConnection();
  app.listen(PORT, () => {
    console.log(`\n🏠 Avya Home CRM API running on port ${PORT}`);
    console.log(`📋 Health check: http://localhost:${PORT}/health`);
    console.log(`🔑 Auth API:     http://localhost:${PORT}/api/auth`);
    console.log(`👥 Associates:   http://localhost:${PORT}/api/associates`);
    console.log(`📊 Dashboard:    http://localhost:${PORT}/api/dashboard\n`);
  });
};

start();

module.exports = app;
