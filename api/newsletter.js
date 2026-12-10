const { handleNewsletterPost, sendJson } = require('../backend/server');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }
  return handleNewsletterPost(req, res);
};
