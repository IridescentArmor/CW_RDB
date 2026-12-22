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

const editors = ['admin', 'operator'];

function getValues(body) {

    const {
        FlightNumber,
        AircraftId,
        CrewId,
        DepartureAirportId,
        ArrivalAirportId,
        ScheduledDeparture,
        ScheduledArrival,
        DistanceKm
    } = body || {};

    const ids = [
        AircraftId,
        CrewId,
        DepartureAirportId,
        ArrivalAirportId
    ];

    const distance = Number(DistanceKm);

    if (
        !validText(FlightNumber, 20) ||
        !ids.every(positiveId) ||
        !validDate(ScheduledDeparture) ||
        !validDate(ScheduledArrival) ||
        ScheduledArrival <= ScheduledDeparture ||
        !['string', 'number'].includes(typeof DistanceKm) ||
        !Number.isFinite(distance) ||
        distance < 0.01 ||
        distance > 9999999.99
    ) {
        fail(400, 'Перевірте заповнення полів рейсу');
    }

    if (
        Number(DepartureAirportId) ===
        Number(ArrivalAirportId)
    ) {
        fail(400, 'Аеропорти повинні відрізнятися');
    }

    return {
        FlightNumber: FlightNumber.trim().toUpperCase(),
        AircraftId: Number(AircraftId),
        CrewId: Number(CrewId),
        DepartureAirportId: Number(DepartureAirportId),
        ArrivalAirportId: Number(ArrivalAirportId),

        ScheduledDeparture:
            ScheduledDeparture.replace('T', ' ') + ':00',

        ScheduledArrival:
            ScheduledArrival.replace('T', ' ') + ':00',

        DistanceKm: distance
    };
}


async function refreshAircraftStatus(db, aircraft) {

    const [active] = await db.execute(`
        SELECT Status
        FROM Flight
        WHERE AircraftId = ?
        AND Status IN (
            'LOADING',
            'IN_FLIGHT',
            'UNLOADING'
        )
        ORDER BY ScheduledDeparture DESC, Id DESC
        LIMIT 1
    `, [aircraft.Id]);

    const [planned] = await db.execute(`
        SELECT Id
        FROM Flight
        WHERE AircraftId = ?
        AND Status = 'PLANNED'
        LIMIT 1
    `, [aircraft.Id]);

    const [maintenance] = await db.execute(`
        SELECT Id
        FROM AircraftMaintenance
        WHERE AircraftId = ?
        AND Status = 'IN_PROGRESS'
        LIMIT 1
    `, [aircraft.Id]);

    let status = 'FREE';

    if (active.length) {
        status = active[0].Status;
    } else if (
        maintenance.length ||
        aircraft.Status === 'MAINTENANCE'
    ) {
        status = 'MAINTENANCE';
    } else if (planned.length) {
        status = 'RESERVED';
    }

    await db.execute(`
        UPDATE Aircraft
        SET Status = ?
        WHERE Id = ?
    `, [status, aircraft.Id]);
}


router.get('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID рейсу');
        }

        const records = await query(req, `
            SELECT
                f.*,

                (
                    SELECT COUNT(*)
                    FROM FlightCargo fc
                    WHERE fc.FlightId = f.Id
                ) AS CargoCount

            FROM Flight f
            WHERE f.Id = ?
        `, [id]);

        if (!records.length) {
            fail(404, 'Рейс не знайдено');
        }

        if (records[0].Status !== 'PLANNED') {
            fail(
                409,
                'Редагувати можна лише запланований рейс'
            );
        }

        res.json(records[0]);
    }
));


router.put('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID рейсу');
        }

        const data = getValues(req.body);

        await transaction(req, async db => {


            const [initial] = await db.execute(`
                SELECT AircraftId, CrewId
                FROM Flight
                WHERE Id = ?
            `, [id]);

            if (!initial.length) {
                fail(404, 'Рейс не знайдено');
            }

            const oldAircraftId = initial[0].AircraftId;
            const oldCrewId = initial[0].CrewId;


            const [aircraft] = await db.execute(`
                SELECT *
                FROM Aircraft
                WHERE Id IN (?, ?)
                ORDER BY Id
                FOR UPDATE
            `, [
                oldAircraftId,
                data.AircraftId
            ]);


            const [crews] = await db.execute(`
                SELECT *
                FROM Crew
                WHERE Id IN (?, ?)
                ORDER BY Id
                FOR UPDATE
            `, [
                oldCrewId,
                data.CrewId
            ]);


            const [flights] = await db.execute(`
                SELECT *
                FROM Flight
                WHERE Id = ?
                FOR UPDATE
            `, [id]);

            if (!flights.length) {
                fail(404, 'Рейс не знайдено');
            }

            const flight = flights[0];

            if (
                Number(flight.AircraftId) !==
                    Number(oldAircraftId) ||
                Number(flight.CrewId) !==
                    Number(oldCrewId)
            ) {
                fail(409, 'Дані рейсу змінилися');
            }

            if (flight.Status !== 'PLANNED') {
                fail(
                    409,
                    'Редагувати можна лише запланований рейс'
                );
            }

            const plane = aircraft.find(a =>
                Number(a.Id) === data.AircraftId
            );

            const oldPlane = aircraft.find(a =>
                Number(a.Id) === Number(oldAircraftId)
            );

            const crew = crews.find(c =>
                Number(c.Id) === data.CrewId
            );

            if (!plane || !oldPlane || !crew) {
                fail(404, 'Літак або екіпаж не знайдено');
            }


            if (!['FREE', 'RESERVED'].includes(plane.Status)) {
                fail(409, 'Літак зараз недоступний');
            }


            if (
                data.DistanceKm >
                Number(plane.FlightRangeKm)
            ) {
                fail(
                    409,
                    'Відстань перевищує дальність польоту літака'
                );
            }

            const [members] = await db.execute(`
                SELECT COUNT(*) AS Total
                FROM CrewMember
                WHERE CrewId = ?
            `, [data.CrewId]);

            if (Number(members[0].Total) < 2) {
                fail(409, 'Екіпаж не укомплектований');
            }


            const [conflicts] = await db.execute(`
                SELECT FlightNumber
                FROM Flight
                WHERE Id <> ?
                AND Status NOT IN (
                    'COMPLETED',
                    'CANCELLED'
                )
                AND (
                    (
                        (AircraftId = ? OR CrewId = ?)
                        AND ScheduledDeparture < ?
                        AND ScheduledArrival > ?
                    )
                    OR (
                        AircraftId = ?
                        AND Status IN (
                            'LOADING',
                            'IN_FLIGHT',
                            'UNLOADING'
                        )
                    )
                )
                LIMIT 1
            `, [
                id,
                data.AircraftId,
                data.CrewId,
                data.ScheduledArrival,
                data.ScheduledDeparture,
                data.AircraftId
            ]);

            if (conflicts.length) {
                fail(
                    409,
                    'Конфлікт із рейсом ' +
                    conflicts[0].FlightNumber
                );
            }


            const [maintenance] = await db.execute(`
                SELECT Id
                FROM AircraftMaintenance
                WHERE AircraftId = ?
                AND Status IN (
                    'PLANNED',
                    'IN_PROGRESS'
                )
                AND (
                    Status = 'IN_PROGRESS'
                    OR (
                        StartAt < ?
                        AND EndAt > ?
                    )
                )
                LIMIT 1
            `, [
                data.AircraftId,
                data.ScheduledArrival,
                data.ScheduledDeparture
            ]);

            if (maintenance.length) {
                fail(
                    409,
                    'Літак проходить або має заплановане обслуговування'
                );
            }


            const [cargo] = await db.execute(`
                SELECT
                    c.Id,
                    c.Name,
                    c.WeightTonnes,
                    c.VolumeM3,
                    c.DepartureAirportId,
                    c.ArrivalAirportId,
                    c.DeliveryDeadline,
                    fc.LegOrder
                FROM FlightCargo fc

                JOIN Cargo c
                    ON c.Id = fc.CargoId

                WHERE fc.FlightId = ?
                FOR UPDATE
            `, [id]);

            let weight = 0;
            let volume = 0;

            for (const item of cargo) {

                if (
                    Number(item.DepartureAirportId) !==
                        data.DepartureAirportId ||

                    Number(item.ArrivalAirportId) !==
                        data.ArrivalAirportId
                ) {
                    fail(
                        409,
                        'Маршрут не відповідає вантажу: ' +
                        item.Name
                    );
                }

                if (
                    item.DeliveryDeadline <
                    data.ScheduledArrival
                ) {
                    fail(
                        409,
                        'Порушено термін доставки вантажу: ' +
                        item.Name
                    );
                }

                weight += Math.round(
                    Number(item.WeightTonnes) * 1000
                );

                volume += Math.round(
                    Number(item.VolumeM3) * 1000
                );
            }


            if (
                weight >
                Math.round(Number(plane.PayloadTonnes) * 1000)
            ) {
                fail(
                    409,
                    'Перевищено вантажопідйомність літака'
                );
            }

            if (
                volume >
                Math.round(Number(plane.CargoVolumeM3) * 1000)
            ) {
                fail(
                    409,
                    'Перевищено місткість літака'
                );
            }

            await db.execute(`
                UPDATE Flight
                SET
                    FlightNumber = ?,
                    AircraftId = ?,
                    CrewId = ?,
                    DepartureAirportId = ?,
                    ArrivalAirportId = ?,
                    ScheduledDeparture = ?,
                    ScheduledArrival = ?,
                    DistanceKm = ?
                WHERE Id = ?
            `, [
                data.FlightNumber,
                data.AircraftId,
                data.CrewId,
                data.DepartureAirportId,
                data.ArrivalAirportId,
                data.ScheduledDeparture,
                data.ScheduledArrival,
                data.DistanceKm,
                id
            ]);


            await db.execute(`
                UPDATE Aircraft
                SET Status = 'RESERVED'
                WHERE Id = ?
            `, [data.AircraftId]);


            if (
                Number(oldAircraftId) !==
                data.AircraftId
            ) {
                await refreshAircraftStatus(
                    db,
                    oldPlane
                );
            }

        });

        res.json({
            message: 'Рейс успішно оновлено'
        });
    }
));

module.exports = router;