const express = require('express');
const crypto = require('crypto');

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


function generateRequestNumber() {

    const date = new Date()
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, '');

    const suffix = crypto
        .randomBytes(6)
        .toString('hex')
        .toUpperCase();

    return 'REQ-' + date + '-' + suffix;
}


function getNotes(value) {

    if (value == null || value === '') {
        return null;
    }

    if (
        typeof value !== 'string' ||
        value.length > 1000
    ) {
        fail(400, 'Некоректне примітка');
    }

    return value.trim() || null;
}


function validDecimal(value, max) {

    if (
        !['number', 'string'].includes(typeof value)
    ) {
        return false;
    }

    return (
        /^\d+(\.\d{1,3})?$/.test(String(value)) &&
        Number(value) > 0 &&
        Number(value) <= max
    );
}


function validateCargo(item, index) {

    item = item || {};

    const prefix = 'Вантаж №' + (index + 1) + ': ';

    if (!validText(item.Name, 200)) {
        fail(400, prefix + 'вкажіть назву');
    }

    if (
        !validDecimal(item.WeightTonnes, 99999.999) ||
        !validDecimal(item.VolumeM3, 9999999.999)
    ) {
        fail(400, prefix + 'некоректна маса або об’єм');
    }

    if (
        !positiveId(item.DepartureAirportId) ||
        !positiveId(item.ArrivalAirportId)
    ) {
        fail(400, prefix + 'оберіть аеропорти');
    }

    if (
        Number(item.DepartureAirportId) ===
        Number(item.ArrivalAirportId)
    ) {
        fail(400, prefix + 'аеропорти повинні відрізнятися');
    }

    if (
        !validDate(item.DeliveryDeadline) ||
        Date.parse(item.DeliveryDeadline + ':00Z') <= Date.now()
    ) {
        fail(400, prefix + 'некоректний термін доставки');
    }

    if (
        !Array.isArray(item.CategoryIds) ||
        !item.CategoryIds.length ||
        !item.CategoryIds.every(positiveId)
    ) {
        fail(400, prefix + 'оберіть категорії');
    }

    return {
        Name: item.Name.trim(),
        WeightTonnes: Number(item.WeightTonnes),
        VolumeM3: Number(item.VolumeM3),

        DepartureAirportId:
            Number(item.DepartureAirportId),

        ArrivalAirportId:
            Number(item.ArrivalAirportId),

        DeliveryDeadline:
            item.DeliveryDeadline.replace('T', ' ') + ':00',

        CategoryIds: [
            ...new Set(item.CategoryIds.map(Number))
        ]
    };
}


router.get('/form-options', allowRoles(writers), route(
    async (req, res) => {

        const result = await query(
            req,
            'CALL GetRequestFormOptions()'
        );

        res.json({
            customers: result[0],
            airports: result[1],
            categories: result[2]
        });
    }
));


router.get('/', allowRoles(readers), route(
    async (req, res) => {

        const requests = await query(req, `
            SELECT
                r.Id,
                r.RequestNumber,
                r.CustomerId,
                r.CreatedAt,
                r.Status,
                r.Notes,

                customer.Name AS CustomerName,

                COALESCE(t.CargoCount, 0) AS CargoCount,
                COALESCE(t.DeliveredCount, 0) AS DeliveredCount,
                COALESCE(t.TotalWeight, 0) AS TotalWeight,
                COALESCE(t.TotalVolume, 0) AS TotalVolume

            FROM TransportRequest r

            JOIN Customer customer
                ON customer.Id = r.CustomerId

            LEFT JOIN (
                SELECT
                    RequestId,
                    COUNT(*) AS CargoCount,

                    SUM(
                        CASE
                            WHEN Status = 'DELIVERED'
                            THEN 1 ELSE 0
                        END
                    ) AS DeliveredCount,

                    SUM(WeightTonnes) AS TotalWeight,
                    SUM(VolumeM3) AS TotalVolume

                FROM Cargo
                GROUP BY RequestId
            ) t ON t.RequestId = r.Id

            ORDER BY r.Id DESC
        `);


        const cargo = await query(req, `
            SELECT
                c.Id,
                c.RequestId,
                c.Name,
                c.WeightTonnes,
                c.VolumeM3,
                c.DeliveryDeadline,
                c.Status,

                COALESCE(
                    dep.IataCode,
                    dep.IcaoCode
                ) AS Departure,

                COALESCE(
                    arr.IataCode,
                    arr.IcaoCode
                ) AS Arrival

            FROM Cargo c

            JOIN Airport dep
                ON dep.Id = c.DepartureAirportId

            JOIN Airport arr
                ON arr.Id = c.ArrivalAirportId

            ORDER BY c.Id
        `);

        const categories = await query(req, `
            SELECT
                ca.CargoId,
                cc.Name

            FROM CargoCategoryAssignment ca

            JOIN CargoCategory cc
                ON cc.Id = ca.CategoryId

            ORDER BY cc.Name
        `);

        for (const item of cargo) {

            item.Categories = categories
                .filter(c =>
                    Number(c.CargoId) === Number(item.Id)
                )
                .map(c => c.Name);
        }

        for (const request of requests) {

            request.Cargo = cargo.filter(c =>
                Number(c.RequestId) === Number(request.Id)
            );
        }

        res.json(requests);
    }
));


router.post('/', allowRoles(writers), route(
    async (req, res) => {

        const {
            CustomerId,
            Notes,
            Cargo
        } = req.body || {};

        if (!positiveId(CustomerId)) {
            fail(400, 'Оберіть замовника');
        }

        if (
            !Array.isArray(Cargo) ||
            !Cargo.length ||
            Cargo.length > 50
        ) {
            fail(
                400,
                'Заявка повинна містити від 1 до 50 вантажів'
            );
        }

        const notes = getNotes(Notes);

        const items = Cargo.map(validateCargo);

        const requestNumber = generateRequestNumber();

        const result = await transaction(req, async db => {

            const [request] = await db.execute(`
                INSERT INTO TransportRequest (
                    RequestNumber,
                    CustomerId,
                    CreatedAt,
                    Status,
                    Notes
                )
                VALUES (?, ?, UTC_TIMESTAMP(), 'NEW', ?)
            `, [
                requestNumber,
                CustomerId,
                notes
            ]);

            const requestId = request.insertId;


            for (const item of items) {

                const [cargo] = await db.execute(`
                    INSERT INTO Cargo (
                        RequestId,
                        Name,
                        WeightTonnes,
                        VolumeM3,
                        DeliveryDeadline,
                        Status,
                        DepartureAirportId,
                        ArrivalAirportId
                    )
                    VALUES (
                        ?, ?, ?, ?, ?,
                        'WAITING_LOADING', ?, ?
                    )
                `, [
                    requestId,
                    item.Name,
                    item.WeightTonnes,
                    item.VolumeM3,
                    item.DeliveryDeadline,
                    item.DepartureAirportId,
                    item.ArrivalAirportId
                ]);


                for (const categoryId of item.CategoryIds) {

                    await db.execute(`
                        INSERT INTO CargoCategoryAssignment (
                            CargoId,
                            CategoryId
                        )
                        VALUES (?, ?)
                    `, [
                        cargo.insertId,
                        categoryId
                    ]);
                }
            }

            return requestId;
        });

        res.status(201).json({
            id: result,
            RequestNumber: requestNumber,
            message: 'Заявку та вантажі успішно створено'
        });
    }
));


router.put('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        const { CustomerId, Notes } = req.body || {};

        if (
            !positiveId(id) ||
            !positiveId(CustomerId)
        ) {
            fail(400, 'Некоректні дані заявки');
        }

        const notes = getNotes(Notes);

        await transaction(req, async db => {

            const [records] = await db.execute(`
                SELECT Status
                FROM TransportRequest
                WHERE Id = ?
                FOR UPDATE
            `, [id]);

            if (!records.length) {
                fail(404, 'Заявку не знайдено');
            }

            if (records[0].Status !== 'NEW') {
                fail(
                    409,
                    'Редагувати можна лише нову заявку'
                );
            }

            await db.execute(`
                UPDATE TransportRequest

                SET CustomerId = ?,
                    Notes = ?

                WHERE Id = ?
            `, [
                CustomerId,
                notes,
                id
            ]);
        });

        res.json({
            message: 'Заявку оновлено'
        });
    }
));


router.patch('/:id/status', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;
        const status = req.body?.Status;

        if (
            !positiveId(id) ||
            !['CONFIRMED', 'CANCELLED'].includes(status)
        ) {
            fail(400, 'Некоректний статус заявки');
        }

        await transaction(req, async db => {

            const [requests] = await db.execute(`
                SELECT Status
                FROM TransportRequest
                WHERE Id = ?
                FOR UPDATE
            `, [id]);

            if (!requests.length) {
                fail(404, 'Заявку не знайдено');
            }

            const current = requests[0].Status;

            const [cargo] = await db.execute(`
                SELECT Id, Status
                FROM Cargo
                WHERE RequestId = ?
                FOR UPDATE
            `, [id]);

            if (status === 'CONFIRMED') {

                if (current !== 'NEW' || !cargo.length) {

                    fail(
                        409,
                        'Неможливо підтвердити заявку'
                    );
                }
            }

            if (status === 'CANCELLED') {

                if (
                    !['NEW', 'CONFIRMED'].includes(current) ||
                    cargo.some(c =>
                        c.Status !== 'WAITING_LOADING'
                    )
                ) {
                    fail(409, 'Перевезення вже розпочато');
                }

                const [assigned] = await db.execute(`
                    SELECT fc.FlightId

                    FROM FlightCargo fc

                    JOIN Cargo c
                        ON c.Id = fc.CargoId

                    WHERE c.RequestId = ?

                    LIMIT 1
                `, [id]);

                if (assigned.length) {
                    fail(
                        409,
                        'Спочатку звільніть вантажі від призначених рейсів'
                    );
                }
            }

            await db.execute(`
                UPDATE TransportRequest
                SET Status = ?
                WHERE Id = ?
            `, [status, id]);

        });

        res.json({
            message: 'Статус заявки оновлено'
        });
    }
));


router.delete('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID заявки');
        }

        await transaction(req, async db => {

            const [requests] = await db.execute(`
                SELECT Status
                FROM TransportRequest
                WHERE Id = ?
                FOR UPDATE
            `, [id]);

            if (!requests.length) {
                fail(404, 'Заявку не знайдено');
            }

            if (requests[0].Status !== 'NEW') {
                fail(409, 'Видалити можна лише нову заявку');
            }

            const [cargo] = await db.execute(`
                SELECT Id, Status
                FROM Cargo
                WHERE RequestId = ?
                FOR UPDATE
            `, [id]);

            if (cargo.some(c =>
                c.Status !== 'WAITING_LOADING'
            )) {
                fail(409, 'Перевезення вже розпочато');
            }

            const [assigned] = await db.execute(`
                SELECT fc.FlightId

                FROM FlightCargo fc

                JOIN Cargo c
                    ON c.Id = fc.CargoId

                WHERE c.RequestId = ?

                LIMIT 1
            `, [id]);

            if (assigned.length) {
                fail(409, 'Вантажі призначено на рейси');
            }

            for (const item of cargo) {

                await db.execute(`
                    DELETE FROM CargoCategoryAssignment
                    WHERE CargoId = ?
                `, [item.Id]);

                await db.execute(`
                    DELETE FROM Cargo
                    WHERE Id = ?
                `, [item.Id]);
            }

            await db.execute(`
                DELETE FROM TransportRequest
                WHERE Id = ?
            `, [id]);

        });

        res.json({
            message: 'Заявку та її вантажі видалено'
        });
    }
));

module.exports = router;