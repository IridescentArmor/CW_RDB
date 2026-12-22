function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            message: 'Необхідно авторизуватися'
        });
    }

    next();
}

function allowRoles(roles) {
    return function (req, res, next) {
        if (!req.session.user) {
            return res.status(401).json({
                message: 'Необхідно авторизуватися'
            });
        }

        if (!roles.includes(req.session.user.role)) {
            return res.status(403).json({
                message: 'Недостатньо прав доступу'
            });
        }

        next();
    };
}

module.exports = { requireAuth, allowRoles };