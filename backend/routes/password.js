const express = require('express');

const { connect } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const router = express.Router();

const roles = [
    'admin',
    'reader',
    'writer',
    'operator'
];

router.post('/', allowRoles(roles), async (req, res) => {

    const {
        currentPassword,
        newPassword,
        confirmPassword
    } = req.body || {};


    if (
        typeof currentPassword !== 'string' ||
        typeof newPassword !== 'string' ||
        typeof confirmPassword !== 'string' ||
        !currentPassword ||
        currentPassword.length > 512
    ) {
        return res.status(400).json({
            message: 'Заповніть усі поля'
        });
    }


    if (
        newPassword.length < 12 ||
        newPassword.length > 128
    ) {
        return res.status(400).json({
            message:
                'Пароль повинен містити від 12 до 128 символів'
        });
    }


    if (newPassword !== confirmPassword) {

        return res.status(400).json({
            message: 'Нові паролі не збігаються'
        });

    }

    if (currentPassword === newPassword) {

        return res.status(400).json({
            message:
                'Новий пароль повинен відрізнятися від поточного'
        });

    }

    const username = req.session.user.username;

    let db;

    try {


        db = await connect(
            username,
            currentPassword
        );

        const [settings] = await db.query(`
            SELECT @@SESSION.sql_mode AS SqlMode
        `);

        const mode = settings[0].SqlMode
            .split(',')
            .filter(value =>
                value !== 'NO_BACKSLASH_ESCAPES'
            )
            .join(',');

        await db.execute(
            'SET SESSION sql_mode = ?',
            [mode]
        );


        await db.query(`
            SET PASSWORD = ?
            REPLACE ?
        `, [
            newPassword,
            currentPassword
        ]);

    } catch (error) {


        console.error(
            'Password change error:',
            error.code
        );

        if (
            error.code === 'ER_ACCESS_DENIED_ERROR' ||
            error.code === 'ER_INCORRECT_CURRENT_PASSWORD'
        ) {

            return res.status(400).json({
                message: 'Невірний поточний пароль'
            });

        }

        if (error.code === 'ER_NOT_VALID_PASSWORD') {

            return res.status(400).json({
                message:
                    'Пароль не відповідає вимогам безпеки MySQL'
            });

        }

        return res.status(500).json({
            message: 'Не вдалося змінити пароль'
        });

    } finally {

        if (db) {
            await db.end().catch(() => {});
        }

    }


    req.session.destroy(error => {

        if (error) {
            console.error('Session destroy error');
        }

        res.clearCookie('connect.sid', {
            path: '/'
        });

        res.json({
            message:
                'Пароль успішно змінено. Увійдіть повторно.'
        });

    });

});

module.exports = router;