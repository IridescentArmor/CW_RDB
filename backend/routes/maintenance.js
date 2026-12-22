const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const {
    fail,
    positiveId,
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
        AircraftId,
        StartAt,
        EndAt,
        Description = ''
    } = body || {};

    if (
        !positiveId(AircraftId) ||
        !validDate(StartAt) ||
        !validDate(EndAt) ||
        EndAt <= StartAt ||
        typeof Description !== 'string' ||
        Description.length > 500
    ) {
        fail(400, 'Перевірте дані обслуговування');
    }

    return [
        Number(AircraftId),
        StartAt.replace('T', ' ') + ':00',
        EndAt.replace('T', ' ') + ':00',
        Description.trim() || null
    ];
}


async function lockMaintenance(db, id) {

    if (!positiveId(id)) {
        fail(400, 'Некоректний ID обслуговування');
    }

    const [initial] = await db.execute(`
        SELECT AircraftId
        FROM AircraftMaintenance
        WHERE Id = ?
    `, [id]);

    if (!initial.length) {
        fail(404, 'Обслуговування не знайдено');
    }

    const aircraftId = initial[0].AircraftId;

    const [planes] = await db.execute(`
        SELECT *
        FROM Aircraft
        WHERE Id = ?
        FOR UPDATE
    `, [aircraftId]);

    const [records] = await db.execute(`
        SELECT *
        FROM AircraftMaintenance
        WHERE Id = ?
        FOR UPDATE
    `, [id]);

    if (!planes.length || !records.length) {
        fail(404, 'Запис не знайдено');
    }

    if (
        Number(records[0].AircraftId) !==
        Number(aircraftId)
    ) {
        fail(409, 'Дані обслуговування змінилися');
    }

    return {
        aircraft: planes[0],
        maintenance: records[0]
    };
}


async function checkPeriod(
    db,
    aircraftId,
    start,
    end,
    maintenanceId
) {

    const [flights] = await db.execute(`
        SELECT FlightNumber
        FROM Flight
        WHERE AircraftId = ?
        AND Status NOT IN ('COMPLETED', 'CANCELLED')
        AND ScheduledDeparture < ?
        AND ScheduledArrival > ?
        LIMIT 1
    `, [aircraftId, end, start]);

    if (flights.length) {
        fail(
            409,
            'Обслуговування перетинається з рейсом ' +
            flights[0].FlightNumber
        );
    }

    const [records] = await db.execute(`
        SELECT Id
        FROM AircraftMaintenance
        WHERE AircraftId = ?
        AND Id <> ?
        AND Status IN ('PLANNED', 'IN_PROGRESS')
        AND StartAt < ?
        AND EndAt > ?
        LIMIT 1
    `, [aircraftId, maintenanceId, end, start]);

    if (records.length) {
        fail(
            409,
            'На цей період вже заплановано обслуговування'
        );
    }
}


router.get('/', allowRoles(readers), route(
    async (req, res) => {

        const result = await query(req, `
            SELECT
                m.*,
                a.RegistrationNumber,
                a.Status AS AircraftStatus,
                t.Name AS AircraftType

            FROM AircraftMaintenance m

            JOIN Aircraft a
                ON a.Id = m.AircraftId

            JOIN AircraftType t
                ON t.Id = a.TypeId

            ORDER BY m.StartAt DESC, m.Id DESC
        `);

        res.json(result);
    }
));

router.post('/', allowRoles(writers), route(
    async (req, res) => {

        const values = getValues(req.body);

        const result = await query(req, `
            INSERT INTO AircraftMaintenance (
                AircraftId,
                StartAt,
                EndAt,
                Description,
                Status
            )
            VALUES (?, ?, ?, ?, 'PLANNED')
        `, values);

        res.status(201).json({
            message: 'Обслуговування заплановано',
            id: result.insertId
        });
    }
));


router.put('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        const [
            aircraftId,
            start,
            end,
            description
        ] = getValues(req.body);

        await transaction(req, async db => {

            const { maintenance } =
                await lockMaintenance(db, id);

            if (maintenance.Status !== 'PLANNED') {
                fail(
                    409,
                    'Редагувати можна лише заплановане обслуговування'
                );
            }

            if (
                Number(maintenance.AircraftId) !==
                Number(aircraftId)
            ) {
                fail(
                    409,
                    'Неможливо змінити літак у створеному записі'
                );
            }

            await checkPeriod(
                db,
                aircraftId,
                start,
                end,
                id
            );

            const [time] = await db.execute(`
                SELECT ? > UTC_TIMESTAMP() AS ValidEnd
            `, [end]);

            if (!Number(time[0].ValidEnd)) {
                fail(
                    400,
                    'Час завершення повинен бути в майбутньому'
                );
            }

            await db.execute(`
                UPDATE AircraftMaintenance
                SET
                    StartAt = ?,
                    EndAt = ?,
                    Description = ?
                WHERE Id = ?
            `, [start, end, description, id]);

        });

        res.json({
            message: 'Обслуговування оновлено'
        });
    }
));


router.patch('/:id/status', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;
        const status = req.body?.status;

        await transaction(req, async db => {

            const {
                aircraft,
                maintenance
            } = await lockMaintenance(db, id);


            if (
                maintenance.Status === 'PLANNED' &&
                status === 'IN_PROGRESS'
            ) {

                const [time] = await db.execute(`
                    SELECT
                        (
                            UTC_TIMESTAMP() >= ?
                            AND UTC_TIMESTAMP() < ?
                        ) AS CanStart
                `, [
                    maintenance.StartAt,
                    maintenance.EndAt
                ]);

                if (!Number(time[0].CanStart)) {
                    fail(
                        409,
                        'Обслуговування можна почати лише у запланований період'
                    );
                }

                const [flights] = await db.execute(`
                    SELECT FlightNumber
                    FROM Flight
                    WHERE AircraftId = ?
                    AND Status IN (
                        'LOADING',
                        'IN_FLIGHT',
                        'UNLOADING'
                    )
                    LIMIT 1
                `, [aircraft.Id]);

                if (
                    flights.length ||
                    ['LOADING', 'IN_FLIGHT', 'UNLOADING']
                        .includes(aircraft.Status)
                ) {
                    fail(
                        409,
                        'Літак зараз виконує рейс'
                    );
                }

                const [active] = await db.execute(`
                    SELECT Id
                    FROM AircraftMaintenance
                    WHERE AircraftId = ?
                    AND Status = 'IN_PROGRESS'
                    AND Id <> ?
                    LIMIT 1
                `, [aircraft.Id, id]);

                if (active.length) {
                    fail(
                        409,
                        'Літак вже проходить обслуговування'
                    );
                }

                await db.execute(`
                    UPDATE AircraftMaintenance
                    SET Status = 'IN_PROGRESS'
                    WHERE Id = ?
                `, [id]);

                await db.execute(`
                    UPDATE Aircraft
                    SET Status = 'MAINTENANCE'
                    WHERE Id = ?
                `, [aircraft.Id]);

            }


            else if (
                maintenance.Status === 'IN_PROGRESS' &&
                status === 'COMPLETED'
            ) {

                await db.execute(`
                    UPDATE AircraftMaintenance
                    SET Status = 'COMPLETED'
                    WHERE Id = ?
                `, [id]);

                const [planned] = await db.execute(`
                    SELECT Id
                    FROM Flight
                    WHERE AircraftId = ?
                    AND Status = 'PLANNED'
                    LIMIT 1
                `, [aircraft.Id]);

                const [active] = await db.execute(`
                    SELECT Id
                    FROM AircraftMaintenance
                    WHERE AircraftId = ?
                    AND Status = 'IN_PROGRESS'
                    LIMIT 1
                `, [aircraft.Id]);

                let newAircraftStatus = 'FREE';

                if (active.length) {
                    newAircraftStatus = 'MAINTENANCE';
                } else if (planned.length) {
                    newAircraftStatus = 'RESERVED';
                }

                await db.execute(`
                    UPDATE Aircraft
                    SET Status = ?
                    WHERE Id = ?
                `, [
                    newAircraftStatus,
                    aircraft.Id
                ]);

            }


            else if (
                maintenance.Status === 'PLANNED' &&
                status === 'CANCELLED'
            ) {

                await db.execute(`
                    UPDATE AircraftMaintenance
                    SET Status = 'CANCELLED'
                    WHERE Id = ?
                `, [id]);

            }

            else {
                fail(
                    400,
                    'Недопустима зміна статусу'
                );
            }

        });

        res.json({
            message: 'Статус обслуговування оновлено'
        });
    }
));

module.exports = router;