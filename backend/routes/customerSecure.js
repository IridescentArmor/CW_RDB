const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const {
    fail,
    positiveId,
    transaction,
    route
} = require('./cargoHelpers');

const router = express.Router();

const editors = ['admin', 'operator'];

router.use(allowRoles(editors));

router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});


function getKeys() {

    const file = path.join(
        process.env.LOCALAPPDATA,
        'AirCarrier',
        'customer-note.key'
    );

    let master;

    try {
        master = fs.readFileSync(file);
    } catch (error) {
        fail(503, 'Ключ шифрування недоступний');
    }

    if (master.length !== 32) {
        fail(503, 'Некоректний ключ шифрування');
    }

    const encryption = crypto
        .createHmac('sha256', master)
        .update('encryption')
        .digest();

    const integrity = crypto
        .createHmac('sha256', master)
        .update('integrity')
        .digest();

    return {
        encryption,
        integrity
    };
}


function makeMac(id, record, key) {

    return crypto
        .createHmac('sha256', key)
        .update(String(Number(id)) + ':')
        .update(record.InitVector)
        .update(record.EncryptedNote)
        .digest();
}


function secureRoute(handler) {

    return route(async (req, res) => {

        try {

            await handler(req, res);

        } catch (error) {

            if (error.httpStatus) {
                throw error;
            }

            console.error(
                'CustomerSecure error:',
                error.code
            );

            fail(
                500,
                'Помилка обробки конфіденційних даних'
            );
        }
    });
}


router.get('/', secureRoute(async (req, res) => {

    const records = await query(req, `
        SELECT
            c.Id,
            c.Name,

            CASE

                WHEN s.CustomerId IS NULL
                    THEN 'EMPTY'

                WHEN s.NoteMac IS NULL
                    THEN 'LEGACY'

                ELSE 'ENCRYPTED'

            END AS SecureStatus

        FROM Customer c

        LEFT JOIN CustomerSecure s
            ON s.CustomerId = c.Id

        ORDER BY c.Name
    `);

    res.json(records);

}));


router.post('/:id/encrypt', secureRoute(
    async (req, res) => {

        const id = req.params.id;
        const note = req.body?.note;

        if (
            !positiveId(id) ||
            typeof note !== 'string' ||
            !note.trim() ||
            Array.from(note).length > 200
        ) {
            fail(
                400,
                'Введіть інформацію довжиною до 200 символів'
            );
        }

        const keys = getKeys();

        await transaction(req, async db => {


            const [customers] = await db.execute(`
                SELECT Id
                FROM Customer
                WHERE Id = ?
                FOR UPDATE
            `, [id]);

            if (!customers.length) {
                fail(404, 'Замовника не знайдено');
            }

            const [existing] = await db.execute(`
                SELECT CustomerId
                FROM CustomerSecure
                WHERE CustomerId = ?
                FOR UPDATE
            `, [id]);

            if (
                existing.length &&
                req.body.replace !== true
            ) {
                fail(
                    409,
                    'Підтвердіть заміну існуючої інформації'
                );
            }


            await db.execute(
                'CALL EncryptCustomerNote(?, ?, ?)',
                [id, note, keys.encryption]
            );

            const [records] = await db.execute(`
                SELECT EncryptedNote, InitVector
                FROM CustomerSecure
                WHERE CustomerId = ?
                FOR UPDATE
            `, [id]);


            const mac = makeMac(
                id,
                records[0],
                keys.integrity
            );

            await db.execute(`
                UPDATE CustomerSecure
                SET NoteMac = ?
                WHERE CustomerId = ?
            `, [mac, id]);

        });

        res.json({
            message: 'Інформацію успішно зашифровано'
        });
    }
));

router.post('/:id/decrypt', secureRoute(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID замовника');
        }

        const keys = getKeys();

        let note;

        await transaction(req, async db => {

            const [records] = await db.execute(`
                SELECT
                    EncryptedNote,
                    InitVector,
                    NoteMac
                FROM CustomerSecure
                WHERE CustomerId = ?
                FOR UPDATE
            `, [id]);

            if (!records.length) {
                fail(
                    404,
                    'Конфіденційні дані відсутні'
                );
            }

            const record = records[0];

            if (!record.NoteMac) {
                fail(
                    409,
                    'Запис створено зі старим ключем'
                );
            }

            const expected = makeMac(
                id,
                record,
                keys.integrity
            );

            if (
                record.NoteMac.length !== expected.length ||
                !crypto.timingSafeEqual(
                    record.NoteMac,
                    expected
                )
            ) {
                fail(
                    409,
                    'Ключ не відповідає запису або дані пошкоджено'
                );
            }


            const [result] = await db.execute(
                'CALL DecryptCustomerNote(?, ?)',
                [id, keys.encryption]
            );

            note = result[0]?.[0]?.DecryptedNote;

            if (note == null) {
                fail(
                    409,
                    'Не вдалося розшифрувати інформацію'
                );
            }

        });

        res.json({ note });
    }
));


router.delete('/:id', secureRoute(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID замовника');
        }

        await query(req, `
            DELETE FROM CustomerSecure
            WHERE CustomerId = ?
        `, [id]);

        res.json({
            message: 'Конфіденційні дані видалено'
        });
    }
));

module.exports = router;