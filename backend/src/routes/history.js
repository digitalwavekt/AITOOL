const express  = require('express');
const router   = express.Router();
const supabase = require('../services/supabase');
const { verifyUser } = require('../middleware/authMiddleware');

// GET /api/history
router.get('/', verifyUser, async (req, res) => {
  try {
    const { project_id, limit = 30, offset = 0 } = req.query;
    let query = supabase
      .from('chat_sessions')
      .select('*')
      .eq('user_id', req.userId)
      .order('updated_at', { ascending: false })
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);
    if (project_id) query = query.eq('project_id', project_id);
    const { data, error } = await query;
    if (error) throw error;
    res.json({ sessions: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/history/:session_id/messages
router.get('/:session_id/messages', verifyUser, async (req, res) => {
  try {
    const { data: session } = await supabase
      .from('chat_sessions')
      .select('*').eq('id', req.params.session_id).eq('user_id', req.userId).single();
    if (!session) return res.status(404).json({ error: 'Session not found' });

    const { data: messages, error } = await supabase
      .from('messages')
      .select('*')
      .eq('session_id', req.params.session_id)
      .order('created_at', { ascending: true });
    if (error) throw error;
    res.json({ session, messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/history/:session_id
router.delete('/:session_id', verifyUser, async (req, res) => {
  try {
    const { error } = await supabase
      .from('chat_sessions')
      .delete().eq('id', req.params.session_id).eq('user_id', req.userId);
    if (error) throw error;
    res.json({ message: 'Session deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/history/:session_id/title
router.put('/:session_id/title', verifyUser, async (req, res) => {
  try {
    const { title } = req.body;
    const { data, error } = await supabase
      .from('chat_sessions')
      .update({ title })
      .eq('id', req.params.session_id).eq('user_id', req.userId)
      .select().single();
    if (error) throw error;
    res.json({ session: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
