const express  = require('express');
const router   = express.Router();
const supabase = require('../services/supabase');
const { verifyUser } = require('../middleware/authMiddleware');

// GET /api/projects
router.get('/', verifyUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('user_id', req.userId)
      .eq('is_archived', false)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    res.json({ projects: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects
router.post('/', verifyUser, async (req, res) => {
  try {
    // Check project limit for plan
    const { data: profile } = await supabase
      .from('profiles').select('subscription_plan').eq('id', req.userId).single();
    const { data: plan } = await supabase
      .from('plans').select('max_projects').eq('id', profile.subscription_plan).single();

    const { count } = await supabase
      .from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', req.userId)
      .eq('is_archived', false);

    if (count >= plan.max_projects) {
      return res.status(403).json({
        error: `Project limit reached (${plan.max_projects} on ${profile.subscription_plan} plan)`,
        upgrade_url: '/subscription'
      });
    }

    const { name, description, system_prompt, model, github_repo_url, github_branch } = req.body;
    const { data, error } = await supabase
      .from('projects')
      .insert({
        user_id: req.userId,
        name, description,
        system_prompt: system_prompt || 'You are a helpful AI assistant.',
        model: model || 'claude-haiku-4-5-20251001',
        github_repo_url, github_branch: github_branch || 'main'
      })
      .select().single();
    if (error) throw error;
    res.status(201).json({ project: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/:id
router.get('/:id', verifyUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('projects').select('*')
      .eq('id', req.params.id).eq('user_id', req.userId).single();
    if (error || !data) return res.status(404).json({ error: 'Project not found' });
    res.json({ project: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/projects/:id
router.put('/:id', verifyUser, async (req, res) => {
  try {
    const { name, description, system_prompt, model, github_repo_url, github_branch } = req.body;
    const { data, error } = await supabase
      .from('projects')
      .update({ name, description, system_prompt, model, github_repo_url, github_branch, updated_at: new Date() })
      .eq('id', req.params.id).eq('user_id', req.userId)
      .select().single();
    if (error) throw error;
    res.json({ project: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/projects/:id (soft delete)
router.delete('/:id', verifyUser, async (req, res) => {
  try {
    const { error } = await supabase
      .from('projects')
      .update({ is_archived: true })
      .eq('id', req.params.id).eq('user_id', req.userId);
    if (error) throw error;
    res.json({ message: 'Project archived successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
