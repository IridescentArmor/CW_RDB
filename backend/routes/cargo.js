const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const {
    fail,
    positiveId,
    validText,
    validDate,
    transaction,
    route
} = require('./cargoHelpers');

const router = express.Router();

const readers = ['admin', 'reader', 'operator'];
const writers = ['admin', 'writer', 'operator'];
const editors = ['admin', 'operator'];



function getValues(body) {
    const {
        RequestId,
        Name,
        WeightTonnes,
        VolumeM3,
        DeliveryDeadline,
        DepartureAirportId,
        ArrivalAirportId,
        CategoryIds
    } = body || {};

    const ids = [
        RequestId,
        DepartureAirportId,
        ArrivalAirportId
    ];

    const weight = Number(WeightTonnes);
    const volume = Number(VolumeM3);

    if (
        !ids.every(positiveId) ||
        !validText(Name, 200) ||
        !validDate(DeliveryDeadline) ||

        !Number.isFinite(weight) ||
        weight < 0.001 ||
        weight > 99999.999 ||

        !Number.isFinite(volume) ||
        volume < 0.001 ||
        volume > 9999999.999
    ) {
        fail(400, 'Перевірте заповнення полів вантажу');
    }

    if (
        Number(DepartureAirportId) ===
        Number(ArrivalAirportId)
    ) {
        fail(400, 'Аеропорти повинні відрізнятися');
    }

    if (
        !Array.isArray(CategoryIds) ||
        !CategoryIds.length ||
        !CategoryIds.every(positiveId)
    ) {
        fail(400, 'Оберіть хоча б одну категорію вантажу');
    }

    const categories = [...new Set(CategoryIds.map(Number))];

    return {
        values: [
            RequestId,
            Name.trim(),
            weight,
            volume,
            DeliveryDeadline.replace('T', ' ') + ':00',
            DepartureAirportId,
            ArrivalAirportId
        ],

        categories
    };
}


async function saveCategories(db, cargoId, categories) {

    for (const categoryId of categories) {

        await db.execute(`
            INSERT INTO CargoCategoryAssignment (
                CargoId,
                CategoryId
            )
            VALUES (?, ?)
        `, [cargoId, categoryId]);

    }
}


async function getEditableCargo(db, id) {

    const [records] = await db.execute(`
        SELECT *
        FROM Cargo
        WHERE Id = ?
        FOR UPDATE
    `, [id]);

    if (!records.length) {
        fail(404, 'Вантаж не знайдено');
    }

    const cargo = records[0];

    if (cargo.Status !== 'WAITING_LOADING') {
        fail(409, 'Вантаж вже перебуває у процесі перевезення');
    }

    const [assigned] = await db.execute(`
        SELECT FlightId
        FROM FlightCargo
        WHERE CargoId = ?
        LIMIT 1
    `, [id]);

    if (assigned.length) {
        fail(409, 'Вантаж вже призначено на рейс');
    }

    const [requests] = await db.execute(`
        SELECT Status
        FROM TransportRequest
        WHERE Id = ?
        FOR UPDATE
    `, [cargo.RequestId]);

    if (
        !requests.length ||
        !['NEW', 'CONFIRMED'].includes(requests[0].Status)
    ) {
        fail(409, 'Заявка недоступна для редагування');
    }

    return {
        cargo,
        requestStatus: requests[0].Status
    };
}

router.get('/', allowRoles(readers), route(
    async (req, res) => {

        const result = await query(req, `
            SELECT
                c.*,
                r.RequestNumber,
                r.Status AS RequestStatus,

                COALESCE(
                    dep.IataCode,
                    dep.IcaoCode
                ) AS DepartureCode,

                dep.City AS DepartureCity,

                COALESCE(
                    arr.IataCode,
                    arr.IcaoCode
                ) AS ArrivalCode,

                arr.City AS ArrivalCity,

                (
                    SELECT GROUP_CONCAT(
                        cc.Name
                        ORDER BY cc.Name
                        SEPARATOR ', '
                    )
                    FROM CargoCategoryAssignment ca
                    JOIN CargoCategory cc
                        ON cc.Id = ca.CategoryId
                    WHERE ca.CargoId = c.Id
                ) AS Categories,

                (
                    SELECT GROUP_CONCAT(
                        ca.CategoryId
                        ORDER BY ca.CategoryId
                    )
                    FROM CargoCategoryAssignment ca
                    WHERE ca.CargoId = c.Id
                ) AS CategoryIds,

                EXISTS (
                    SELECT 1
                    FROM FlightCargo fc
                    WHERE fc.CargoId = c.Id
                ) AS Assigned,

                (
                    SELECT GROUP_CONCAT(
                        f.FlightNumber
                        ORDER BY fc.LegOrder
                        SEPARATOR ', '
                    )
                    FROM FlightCargo fc
                    JOIN Flight f
                        ON f.Id = fc.FlightId
                    WHERE fc.CargoId = c.Id
                ) AS FlightNumbers

            FROM Cargo c

            JOIN TransportRequest r
                ON r.Id = c.RequestId

            JOIN Airport dep
                ON dep.Id = c.DepartureAirportId

            JOIN Airport arr
                ON arr.Id = c.ArrivalAirportId

            ORDER BY c.DeliveryDeadline, c.Id
        `);

        res.json(result);
    }
));


router.post('/', allowRoles(writers), route(
    async (req, res) => {

        const { values, categories } = getValues(req.body);

        const id = await transaction(req, async db => {

            const [result] = await db.execute(`
                INSERT INTO Cargo (
                    RequestId,
                    Name,
                    WeightTonnes,
                    VolumeM3,
                    DeliveryDeadline,
                    DepartureAirportId,
                    ArrivalAirportId,
                    Status
                )
                VALUES (
                    ?, ?, ?, ?, ?, ?, ?,
                    'WAITING_LOADING'
                )
            `, values);

            await saveCategories(
                db,
                result.insertId,
                categories
            );

            return result.insertId;
        });

        res.status(201).json({
            message: 'Вантаж створено',
            id
        });
    }
));


router.put('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        const { values, categories } = getValues(req.body);

        await transaction(req, async db => {

            const { cargo } = await getEditableCargo(db, id);

            if (
                Number(values[0]) !==
                Number(cargo.RequestId)
            ) {
                fail(409, 'Неможливо змінити заявку вантажу');
            }

            await db.execute(`
                UPDATE Cargo
                SET
                    Name = ?,
                    WeightTonnes = ?,
                    VolumeM3 = ?,
                    DeliveryDeadline = ?,
                    DepartureAirportId = ?,
                    ArrivalAirportId = ?
                WHERE Id = ?
            `, [...values.slice(1), id]);


            await db.execute(`
                DELETE FROM CargoCategoryAssignment
                WHERE CargoId = ?
            `, [id]);


            await saveCategories(db, id, categories);
        });

        res.json({
            message: 'Вантаж оновлено'
        });
    }
));


router.delete('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        await transaction(req, async db => {

            const {
                cargo,
                requestStatus
            } = await getEditableCargo(db, id);

            if (requestStatus === 'CONFIRMED') {

                const [records] = await db.execute(`
                    SELECT COUNT(*) AS Total
                    FROM Cargo
                    WHERE RequestId = ?
                `, [cargo.RequestId]);

                if (Number(records[0].Total) <= 1) {
                    fail(
                        409,
                        'Не можна видалити останній вантаж підтвердженої заявки'
                    );
                }
            }

            await db.execute(`
                DELETE FROM CargoCategoryAssignment
                WHERE CargoId = ?
            `, [id]);

            await db.execute(`
                DELETE FROM Cargo
                WHERE Id = ?
            `, [id]);
        });

        res.json({
            message: 'Вантаж видалено'
        });
    }
));


router.patch('/:id/deliver', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        await transaction(req, async db => {

            const [records] = await db.execute(`
                SELECT *
                FROM Cargo
                WHERE Id = ?
                FOR UPDATE
            `, [id]);

            if (!records.length) {
                fail(404, 'Вантаж не знайдено');
            }

            const cargo = records[0];

            if (cargo.Status !== 'WAITING_CUSTOMER') {
                fail(
                    409,
                    'Вантаж ще не готовий до видачі замовнику'
                );
            }

            const [requests] = await db.execute(`
                SELECT Status
                FROM TransportRequest
                WHERE Id = ?
                FOR UPDATE
            `, [cargo.RequestId]);

            if (
                !requests.length ||
                requests[0].Status === 'CANCELLED'
            ) {
                fail(409, 'Заявка недоступна');
            }

            await db.execute(`
                UPDATE Cargo
                SET Status = 'DELIVERED'
                WHERE Id = ?
            `, [id]);


            const [remaining] = await db.execute(`
                SELECT COUNT(*) AS Total
                FROM Cargo
                WHERE RequestId = ?
                AND Status <> 'DELIVERED'
            `, [cargo.RequestId]);

        

            if (Number(remaining[0].Total) === 0) {

                await db.execute(`
                    UPDATE TransportRequest
                    SET Status = 'COMPLETED'
                    WHERE Id = ?
                `, [cargo.RequestId]);

            }

        });

        res.json({
            message: 'Отримання вантажу підтверджено'
        });
    }
));

module.exports = router;