const express   = require('express');
const router    = express.Router();
const Anthropic = require('@anthropic-ai/sdk');
const supabase  = require('../services/supabase');
const { verifyUser }      = require('../middleware/authMiddleware');
const { checkPlanLimits } = require('../middleware/planCheck');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Cost per 1M tokens (USD)
const MODEL_COSTS = {
  'claude-haiku-4-5-20251001': { input: 0.80,  output: 4.00  },
  'claude-sonnet-4-6':         { input: 3.00,  output: 15.00 },
  'claude-opus-4-6':           { input: 15.00, output: 75.00 }
};

// POST /api/chat/send  ─ Streaming SSE
router.post('/send', verifyUser, checkPlanLimits, async (req, res) => {
  const { message, model, session_id, project_id, conversation_history = [] } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  // Fetch system prompt from project if linked
  let systemPrompt = 'You are a helpful AI assistant.';
  if (project_id) {
    const { data: proj } = await supabase
      .from('projects')
      .select('system_prompt')
      .eq('id', project_id)
      .eq('user_id', req.userId)
      .single();
    if (proj?.system_prompt) systemPrompt = proj.system_prompt;
  }

  // Build message history for Claude
  const messages = [
    ...conversation_history.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: message }
  ];

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let fullResponse     = '';
  let inputTokens      = 0;
  let outputTokens     = 0;
  let currentSessionId = session_id;

  try {
    // Create new session if needed
    if (!currentSessionId) {
      const title = message.length > 60 ? message.substring(0, 60) + '...' : message;
      const { data: newSession, error: sErr } = await supabase
        .from('chat_sessions')
        .insert({ user_id: req.userId, project_id: project_id || null, title, model })
        .select().single();
      if (sErr) throw sErr;
      currentSessionId = newSession.id;
      res.write(`data: ${JSON.stringify({ type: 'session_created', session_id: currentSessionId })}\n\n`);
    }

    // Stream Claude response
    const stream = await anthropic.messages.stream({
      model,
      max_tokens: 4096,
      system: systemPrompt,
      messages
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta?.type === 'text_delta') {
        const text = chunk.delta.text;
        fullResponse += text;
        res.write(`data: ${JSON.stringify({ type: 'delta', content: text })}\n\n`);
      }
      if (chunk.type === 'message_start' && chunk.message?.usage) {
        inputTokens = chunk.message.usage.input_tokens;
      }
      if (chunk.type === 'message_delta' && chunk.usage) {
        outputTokens = chunk.usage.output_tokens;
      }
    }

    const totalTokens = inputTokens + outputTokens;

    // Save messages to DB in parallel
    await Promise.all([
      supabase.from('messages').insert({
        session_id: currentSessionId, user_id: req.userId,
        role: 'user', content: message, tokens_used: inputTokens, model
      }),
      supabase.from('messages').insert({
        session_id: currentSessionId, user_id: req.userId,
        role: 'assistant', content: fullResponse, tokens_used: outputTokens, model
      })
    ]);

    // Update session stats + deduct tokens
    const modelCost = MODEL_COSTS[model] || MODEL_COSTS['claude-haiku-4-5-20251001'];
    const costUsd   = ((inputTokens / 1e6) * modelCost.input) + ((outputTokens / 1e6) * modelCost.output);

    await Promise.all([
      supabase.from('chat_sessions').update({
        message_count: req.profile.message_count + 2,
        updated_at: new Date()
      }).eq('id', currentSessionId),

      supabase.rpc('increment_tokens_used', { user_id: req.userId, amount: totalTokens }),

      supabase.from('api_usage_log').insert({
        user_id: req.userId, session_id: currentSessionId, model,
        input_tokens: inputTokens, output_tokens: outputTokens,
        total_tokens: totalTokens, cost_usd: costUsd
      })
    ]);

    res.write(`data: ${JSON.stringify({
      type: 'done',
      session_id: currentSessionId,
      tokens: { input: inputTokens, output: outputTokens, total: totalTokens }
    })}\n\n`);
    res.end();

  } catch (err) {
    console.error('Chat error:', err);
    res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
    res.end();
  }
});

// GET /api/chat/models
router.get('/models', verifyUser, async (req, res) => {
  try {
    const { data: profile } = await supabase
      .from('profiles').select('subscription_plan').eq('id', req.userId).single();
    const { data: plan } = await supabase
      .from('plans').select('models_allowed').eq('id', profile.subscription_plan).single();

    const MODEL_INFO = {
      'claude-haiku-4-5-20251001': { name: 'Claude Haiku',  desc: 'Fast & efficient',     badge: '⚡', tier: 'Free'  },
      'claude-sonnet-4-6':         { name: 'Claude Sonnet', desc: 'Balanced performance',  badge: '🔥', tier: 'Basic' },
      'claude-opus-4-6':           { name: 'Claude Opus',   desc: 'Most powerful',         badge: '💎', tier: 'Pro'  }
    };

    const models = plan.models_allowed.map(id => ({ id, ...MODEL_INFO[id] }));
    res.json({ models, current_plan: profile.subscription_plan });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
