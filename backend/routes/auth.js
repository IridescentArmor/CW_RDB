const express = require('express');
const { connect } = require('../db');

const router = express.Router();

const roles = {
    air_admin: 'admin',
    air_reader: 'reader',
    air_writer: 'writer',
    air_operator: 'operator'
};

router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!Object.hasOwn(roles, username) || !password) {
        return res.status(401).json({
            message: 'Невірний логін або пароль'
        });
    }

    try {
        const db = await connect(username, password);
        await db.end();

        req.session.regenerate((error) => {
            if (error) {
                return res.status(500).json({
                    message: 'Помилка створення сесії'
                });
            }

            req.session.user = {
                username: username,
                password: password,
                role: roles[username]
            };

            res.json({
                username: username,
                role: roles[username]
            });
        });

    } catch (error) {
        if (error.code === 'ER_ACCESS_DENIED_ERROR' ||
            error.code === 'ER_DBACCESS_DENIED_ERROR') {
            return res.status(401).json({
                message: 'Невірний логін або пароль'
            });
        }

        res.status(500).json({
            message: 'Помилка підключення до бази даних'
        });
    }
});

router.get('/me', (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            message: 'Необхідно авторизуватися'
        });
    }

    res.json({
        username: req.session.user.username,
        role: req.session.user.role
    });
});

router.post('/logout', (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                message: 'Помилка завершення сесії'
            });
        }

        res.clearCookie('connect.sid');

        res.json({
            message: 'Ви вийшли із системи'
        });
    });
});

module.exports = router;