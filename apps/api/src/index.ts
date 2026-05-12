import * as dotenv from 'dotenv';
import path from 'path';

// Load the root .env file
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

// Disable unauthorized TLS rejection for corporate proxies parsing Anthropic calls
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

import express from 'express';
import cors from 'cors';
import knowledgeRoutes from './routes/knowledgeRoutes';
import agentRoutes from './routes/agentRoutes';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/knowledge-base', knowledgeRoutes);
app.use('/api/agent', agentRoutes);

app.listen(PORT, () => {
  console.log(`AgentiX API Server running on port ${PORT}`);
});
