const { handleEnquiriesGet, sendJson } = require('../backend/server');

module.exports = (req, res) => {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }
  return handleEnquiriesGet(req, res);
};
