function ensureAuthenticated(req, res, next) {
    if (req.isAuthenticated && req.isAuthenticated()) {
        return next();
    }

    const wantsJson = req.accepts(['html', 'json']) === 'json' || req.xhr || req.originalUrl.startsWith('/api');

    if (wantsJson) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    return res.redirect('/auth/discord');
}

module.exports = {
    ensureAuthenticated
};
