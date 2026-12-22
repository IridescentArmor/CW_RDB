const express = require('express');
const { query, connect } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const router = express.Router();

const readers = ['admin', 'reader', 'operator'];
const editors = ['admin', 'operator'];

const transitions = {
    PLANNED: ['LOADING', 'CANCELLED'],
    LOADING: ['IN_FLIGHT', 'CANCELLED'],
    IN_FLIGHT: ['UNLOADING'],
    UNLOADING: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: []
};

function fail(status, message) {
    const error = new Error(message);
    error.httpStatus = status;
    throw error;
}

function handleError(error, res, next) {
    if (error.httpStatus) {
        return res.status(error.httpStatus).json({
            message: error.message
        });
    }

    if (
        error.code === 'ER_LOCK_DEADLOCK' ||
        error.code === 'ER_LOCK_WAIT_TIMEOUT'
    ) {
        return res.status(409).json({
            message: 'Дані змінюються іншим користувачем. Повторіть спробу.'
        });
    }

    next(error);
}

function positiveId(value) {
    return (
        typeof value === 'string' ||
        typeof value === 'number'
    ) &&
        Number.isSafeInteger(Number(value)) &&
        Number(value) > 0 &&
        Number(value) <= 2147483647;
}

function validDate(value) {
    if (
        typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(value + ':00Z');

    return Number(value.slice(0, 4)) >= 1000 &&
        !isNaN(date.getTime()) &&
        date.toISOString().slice(0, 16) === value;
}

function getPeriod(start, end) {
    if (
        !validDate(start) ||
        !validDate(end) ||
        end <= start
    ) {
        fail(400, 'Перевірте дату та час рейсу');
    }

    return [
        start.replace('T', ' ') + ':00',
        end.replace('T', ' ') + ':00'
    ];
}

function validDistance(value) {
    return (
        typeof value === 'string' ||
        typeof value === 'number'
    ) &&
        Number.isFinite(Number(value)) &&
        Number(value) >= 0.01 &&
        Number(value) <= 9999999.99;
}


async function transaction(req, work) {
    const db = await connect(
        req.session.user.username,
        req.session.user.password
    );

    try {
        await db.query(
            'SET TRANSACTION ISOLATION LEVEL READ COMMITTED'
        );

        await db.beginTransaction();

        const result = await work(db);

        await db.commit();

        return result;

    } catch (error) {
        await db.rollback();
        throw error;

    } finally {
        await db.end();
    }
}


async function checkBooking(
    db,
    aircraft,
    crewId,
    start,
    end,
    distance
) {
    if (!['FREE', 'RESERVED'].includes(aircraft.Status)) {
        fail(409, 'Літак зараз недоступний');
    }

    if (distance > Number(aircraft.FlightRangeKm)) {
        fail(
            409,
            'Відстань перевищує дальність польоту літака'
        );
    }

    const [conflicts] = await db.execute(`
        SELECT Id
        FROM Flight
        WHERE Status NOT IN ('COMPLETED', 'CANCELLED')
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
        aircraft.Id,
        crewId,
        end,
        start,
        aircraft.Id
    ]);

    if (conflicts.length) {
        fail(
            409,
            'Літак або екіпаж зайняті у вибраний період'
        );
    }

    const [maintenance] = await db.execute(`
        SELECT Id
        FROM AircraftMaintenance
        WHERE AircraftId = ?
        AND Status IN ('PLANNED', 'IN_PROGRESS')
        AND (
            Status = 'IN_PROGRESS'
            OR (StartAt < ? AND EndAt > ?)
        )
        LIMIT 1
    `, [aircraft.Id, end, start]);

    if (maintenance.length) {
        fail(
            409,
            'Літак перебуває або запланований на технічне обслуговування'
        );
    }
}


const aircraftStateSql = `
    SELECT
        a.*,
        t.Name AS AircraftType,

        CASE
            WHEN af.Status = 'IN_FLIGHT'
            THEN CONCAT(
                CONVERT(
                    COALESCE(dep.IataCode, dep.IcaoCode)
                    USING utf8mb4
                ) COLLATE utf8mb4_0900_ai_ci,

                ' → ',

                CONVERT(
                    COALESCE(arr.IataCode, arr.IcaoCode)
                    USING utf8mb4
                ) COLLATE utf8mb4_0900_ai_ci
            )

            WHEN af.Status = 'LOADING'
            THEN CONCAT(
                CONVERT(
                    COALESCE(dep.IataCode, dep.IcaoCode)
                    USING utf8mb4
                ) COLLATE utf8mb4_0900_ai_ci,

                ' — ',
                dep.City
            )

            WHEN af.Status = 'UNLOADING'
            THEN CONCAT(
                CONVERT(
                    COALESCE(arr.IataCode, arr.IcaoCode)
                    USING utf8mb4
                ) COLLATE utf8mb4_0900_ai_ci,

                ' — ',
                arr.City
            )

            WHEN lastAirport.Id IS NOT NULL
            THEN CONCAT(
                CONVERT(
                    COALESCE(
                        lastAirport.IataCode,
                        lastAirport.IcaoCode
                    )
                    USING utf8mb4
                ) COLLATE utf8mb4_0900_ai_ci,

                ' — ',
                lastAirport.City
            )

            ELSE CONCAT(
                CONVERT(
                    COALESCE(ba.IataCode, ba.IcaoCode)
                    USING utf8mb4
                ) COLLATE utf8mb4_0900_ai_ci,

                ' — ',
                ba.City,
                ' (база)'
            )
        END AS AircraftLocation,

        CASE
            WHEN af.Status = 'IN_FLIGHT'
            THEN 'У польоті, маршрут'

            WHEN af.Status IN ('LOADING', 'UNLOADING')
            THEN 'За активним рейсом'

            WHEN lastAirport.Id IS NOT NULL
            THEN 'Останнє фактичне прибуття'

            ELSE 'Місцеположення невідоме; вказано базу'
        END AS LocationSource,

        af.FlightNumber AS ActiveFlight,
        af.Status AS ActiveFlightStatus

    FROM Aircraft a

    JOIN AircraftType t
        ON t.Id = a.TypeId

    JOIN Airport ba
        ON ba.Id = a.BaseAirportId

    LEFT JOIN Flight af ON af.Id = (
        SELECT f.Id
        FROM Flight f
        WHERE f.AircraftId = a.Id
        AND f.Status IN (
            'LOADING',
            'IN_FLIGHT',
            'UNLOADING'
        )
        ORDER BY f.ScheduledDeparture DESC, f.Id DESC
        LIMIT 1
    )

    LEFT JOIN Airport dep
        ON dep.Id = af.DepartureAirportId

    LEFT JOIN Airport arr
        ON arr.Id = af.ArrivalAirportId

    LEFT JOIN Airport lastAirport ON lastAirport.Id = (
        SELECT f.ArrivalAirportId
        FROM Flight f
        WHERE f.AircraftId = a.Id
        AND f.ActualArrival IS NOT NULL
        AND f.Status IN ('UNLOADING', 'COMPLETED')
        ORDER BY f.ActualArrival DESC, f.Id DESC
        LIMIT 1
    )
`;


router.get(
    '/aircraft-state',
    allowRoles(readers),
    async (req, res, next) => {
        try {
            const result = await query(
                req,
                aircraftStateSql + ' ORDER BY a.Id'
            );

            res.json(result);

        } catch (error) {
            next(error);
        }
    }
);


router.get(
    '/availability',
    allowRoles(readers),
    async (req, res, next) => {
        try {
            const [start, end] = getPeriod(
                req.query.ScheduledDeparture,
                req.query.ScheduledArrival
            );

            const distance = req.query.DistanceKm;

            if (!validDistance(distance)) {
                fail(400, 'Вкажіть коректну відстань');
            }

            const aircraft = await query(req, `
                SELECT
                    a.Id,
                    a.RegistrationNumber,
                    a.Status,

                    CASE
                        WHEN a.Status NOT IN ('FREE', 'RESERVED')
                        THEN 'Літак зараз недоступний'

                        WHEN EXISTS (
                            SELECT 1
                            FROM Flight f
                            WHERE f.AircraftId = a.Id
                            AND f.Status IN (
                                'LOADING',
                                'IN_FLIGHT',
                                'UNLOADING'
                            )
                        )
                        THEN 'Літак виконує рейс'

                        WHEN a.FlightRangeKm < ?
                        THEN 'Недостатня дальність'

                        WHEN EXISTS (
                            SELECT 1
                            FROM Flight f
                            WHERE f.AircraftId = a.Id
                            AND f.Status NOT IN (
                                'COMPLETED',
                                'CANCELLED'
                            )
                            AND f.ScheduledDeparture < ?
                            AND f.ScheduledArrival > ?
                        )
                        THEN 'Зайнятий у цей період'

                        WHEN EXISTS (
                            SELECT 1
                            FROM AircraftMaintenance m
                            WHERE m.AircraftId = a.Id
                            AND m.Status IN (
                                'PLANNED',
                                'IN_PROGRESS'
                            )
                            AND (
                                m.Status = 'IN_PROGRESS'
                                OR (
                                    m.StartAt < ?
                                    AND m.EndAt > ?
                                )
                            )
                        )
                        THEN 'Технічне обслуговування'

                        ELSE NULL

                    END AS Reason

                FROM Aircraft a
                ORDER BY a.Id
            `, [
                Number(distance),
                end,
                start,
                end,
                start
            ]);

            const crews = await query(req, `
                SELECT
                    c.Id,
                    c.Name,

                    CASE WHEN EXISTS (
                        SELECT 1
                        FROM Flight f
                        WHERE f.CrewId = c.Id
                        AND f.Status NOT IN (
                            'COMPLETED',
                            'CANCELLED'
                        )
                        AND f.ScheduledDeparture < ?
                        AND f.ScheduledArrival > ?
                    )
                    THEN 'Зайнятий у цей період'
                    ELSE NULL
                    END AS Reason

                FROM Crew c
                ORDER BY c.Id
            `, [end, start]);

            res.json({
                aircraft,
                crews
            });

        } catch (error) {
            handleError(error, res, next);
        }
    }
);


router.get(
    '/cargo-options',
    allowRoles(readers),
    async (req, res, next) => {
        try {
            const result = await query(req, `
                SELECT
                    c.Id,
                    c.Name,
                    c.WeightTonnes,
                    c.VolumeM3,
                    c.DepartureAirportId,
                    c.ArrivalAirportId,
                    c.DeliveryDeadline,
                    r.RequestNumber,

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
                    ) AS CategoryIds

                FROM Cargo c

                JOIN TransportRequest r
                    ON r.Id = c.RequestId

                WHERE c.Status = 'WAITING_LOADING'

                AND r.Status IN (
                    'CONFIRMED',
                    'IN_PROGRESS'
                )

                AND NOT EXISTS (
                    SELECT 1
                    FROM FlightCargo fc
                    WHERE fc.CargoId = c.Id
                )

                ORDER BY c.Id
            `);

            const categories = await query(req, `
                SELECT Id, Name
                FROM CargoCategory
                ORDER BY Name, Id
            `);

            res.json({
                cargo: result,
                categories
            });

        } catch (error) {
            next(error);
        }
    }
);


router.get(
    '/',
    allowRoles(readers),
    async (req, res, next) => {
        try {
            const result = await query(req, `
                SELECT
                    v.*,
                    ast.AircraftType,
                    f.AircraftId,
                    f.ActualDeparture,
                    f.ActualArrival,
                    f.DistanceKm,

                    COALESCE(
                        ast.ActiveFlightStatus,
                        ast.Status
                    ) AS AircraftStatus,

                    ast.AircraftLocation,
                    ast.LocationSource,

                    ROUND(
                        f.TotalWeightTonnes *
                        f.DistanceKm *
                        ast.CostPerTonneKm,
                        2
                    ) AS FlightCost,

                    (
                        SELECT GROUP_CONCAT(
                            DISTINCT cc.Name
                            ORDER BY cc.Name
                            SEPARATOR ', '
                        )
                        FROM FlightCargo fc
                        JOIN CargoCategoryAssignment ca
                            ON ca.CargoId = fc.CargoId
                        JOIN CargoCategory cc
                            ON cc.Id = ca.CategoryId
                        WHERE fc.FlightId = f.Id
                    ) AS CargoCategories

                FROM FlightDetailsView v

                JOIN Flight f
                    ON v.FlightId = f.Id

                JOIN (${aircraftStateSql}) ast
                    ON ast.Id = f.AircraftId

                ORDER BY v.ScheduledDeparture
            `);

            res.json(result);

        } catch (error) {
            next(error);
        }
    }
);


router.post(
    '/',
    allowRoles(editors),
    async (req, res, next) => {
        try {
            const {
                FlightNumber,
                AircraftId,
                CrewId,
                DepartureAirportId,
                ArrivalAirportId,
                ScheduledDeparture,
                ScheduledArrival,
                DistanceKm,
                CargoIds = []
            } = req.body || {};

            const ids = [
                AircraftId,
                CrewId,
                DepartureAirportId,
                ArrivalAirportId
            ];

            if (
                typeof FlightNumber !== 'string' ||
                !FlightNumber.trim() ||
                FlightNumber.trim().length > 20 ||
                !ids.every(positiveId) ||
                !validDistance(DistanceKm) ||
                !Array.isArray(CargoIds) ||
                !CargoIds.every(positiveId)
            ) {
                fail(400, 'Перевірте заповнення полів');
            }

            if (
                Number(DepartureAirportId) ===
                Number(ArrivalAirportId)
            ) {
                fail(400, 'Аеропорти повинні відрізнятися');
            }

            const [start, end] = getPeriod(
                ScheduledDeparture,
                ScheduledArrival
            );

            const cargoIds = CargoIds
                .map(Number)
                .sort((a, b) => a - b);

            if (
                new Set(cargoIds).size !== cargoIds.length
            ) {
                fail(400, 'Вантажі не повинні повторюватися');
            }

            const id = await transaction(req, async db => {

                const [planes] = await db.execute(`
                    SELECT *
                    FROM Aircraft
                    WHERE Id = ?
                    FOR UPDATE
                `, [AircraftId]);

                const [crews] = await db.execute(`
                    SELECT Id
                    FROM Crew
                    WHERE Id = ?
                    FOR UPDATE
                `, [CrewId]);

                if (!planes.length || !crews.length) {
                    fail(404, 'Літак або екіпаж не знайдено');
                }

                const plane = planes[0];

                await checkBooking(
                    db,
                    plane,
                    CrewId,
                    start,
                    end,
                    Number(DistanceKm)
                );

                let weight = 0;
                let volume = 0;


                for (const cargoId of cargoIds) {

                    const [cargo] = await db.execute(`
                        SELECT *
                        FROM Cargo
                        WHERE Id = ?
                        FOR UPDATE
                    `, [cargoId]);

                    if (!cargo.length) {
                        fail(404, 'Вантаж не знайдено');
                    }

                    const c = cargo[0];

                    const [requests] = await db.execute(`
                        SELECT Status
                        FROM TransportRequest
                        WHERE Id = ?
                        FOR UPDATE
                    `, [c.RequestId]);

                    if (
                        c.Status !== 'WAITING_LOADING' ||
                        !requests.length ||
                        !['CONFIRMED', 'IN_PROGRESS']
                            .includes(requests[0].Status)
                    ) {
                        fail(
                            409,
                            'Вантаж недоступний або заявку не підтверджено'
                        );
                    }

                    if (c.DeliveryDeadline < end) {
                        fail(
                            409,
                            'Рейс прибуває пізніше терміну доставки вантажу'
                        );
                    }

                    if (
                        Number(c.DepartureAirportId) !==
                        Number(DepartureAirportId) ||

                        Number(c.ArrivalAirportId) !==
                        Number(ArrivalAirportId)
                    ) {
                        fail(
                            409,
                            'Маршрут вантажу не відповідає маршруту рейсу'
                        );
                    }

                    const [assigned] = await db.execute(`
                        SELECT FlightId
                        FROM FlightCargo
                        WHERE CargoId = ?
                        LIMIT 1
                    `, [cargoId]);

                    if (assigned.length) {
                        fail(
                            409,
                            'Вантаж вже призначено на рейс'
                        );
                    }

                    weight += Math.round(
                        Number(c.WeightTonnes) * 1000
                    );

                    volume += Math.round(
                        Number(c.VolumeM3) * 1000
                    );
                }


                if (
                    weight > Math.round(
                        Number(plane.PayloadTonnes) * 1000
                    )
                ) {
                    fail(
                        409,
                        'Перевищено вантажопідйомність літака'
                    );
                }

                if (
                    volume > Math.round(
                        Number(plane.CargoVolumeM3) * 1000
                    )
                ) {
                    fail(
                        409,
                        'Перевищено місткість літака'
                    );
                }


                const [result] = await db.execute(`
                    INSERT INTO Flight (
                        FlightNumber,
                        AircraftId,
                        CrewId,
                        DepartureAirportId,
                        ArrivalAirportId,
                        ScheduledDeparture,
                        ScheduledArrival,
                        DistanceKm,
                        Status
                    )
                    VALUES (
                        ?, ?, ?, ?, ?, ?, ?, ?, 'PLANNED'
                    )
                `, [
                    FlightNumber.trim().toUpperCase(),
                    AircraftId,
                    CrewId,
                    DepartureAirportId,
                    ArrivalAirportId,
                    start,
                    end,
                    DistanceKm
                ]);


                for (const cargoId of cargoIds) {
                    await db.execute(`
                        INSERT INTO FlightCargo (
                            FlightId,
                            CargoId,
                            LegOrder
                        )
                        VALUES (?, ?, 1)
                    `, [
                        result.insertId,
                        cargoId
                    ]);
                }


                await db.execute(`
                    UPDATE Aircraft
                    SET Status = 'RESERVED'
                    WHERE Id = ?
                `, [AircraftId]);

                return result.insertId;
            });

            res.status(201).json({
                message: 'Рейс успішно створено',
                id
            });

        } catch (error) {
            handleError(error, res, next);
        }
    }
);


router.patch(
    '/:id/status',
    allowRoles(editors),
    async (req, res, next) => {
        try {
            const id = req.params.id;
            const status = req.body?.status;

            if (
                !positiveId(id) ||
                typeof status !== 'string'
            ) {
                fail(400, 'Некоректний рейс або статус');
            }

            await transaction(req, async db => {

                const [initial] = await db.execute(`
                    SELECT AircraftId, CrewId
                    FROM Flight
                    WHERE Id = ?
                `, [id]);

                if (!initial.length) {
                    fail(404, 'Рейс не знайдено');
                }

                const {
                    AircraftId,
                    CrewId
                } = initial[0];

                const [planes] = await db.execute(`
                    SELECT *
                    FROM Aircraft
                    WHERE Id = ?
                    FOR UPDATE
                `, [AircraftId]);

                await db.execute(`
                    SELECT Id
                    FROM Crew
                    WHERE Id = ?
                    FOR UPDATE
                `, [CrewId]);

                const [flights] = await db.execute(`
                    SELECT *
                    FROM Flight
                    WHERE Id = ?
                    FOR UPDATE
                `, [id]);

                if (!flights.length || !planes.length) {
                    fail(404, 'Рейс або літак не знайдено');
                }

                const f = flights[0];
                const plane = planes[0];

                if (
                    f.AircraftId !== AircraftId ||
                    f.CrewId !== CrewId
                ) {
                    fail(409, 'Призначення рейсу змінилося');
                }

                const allowed = transitions[f.Status] || [];

                if (!allowed.includes(status)) {
                    fail(400, 'Недопустима зміна статусу');
                }


                if (
                    status === 'LOADING' ||
                    status === 'IN_FLIGHT'
                ) {

                    if (plane.Status === 'MAINTENANCE') {
                        fail(
                            409,
                            'Літак на технічному обслуговуванні'
                        );
                    }

                    const [active] = await db.execute(`
                        SELECT Id
                        FROM Flight
                        WHERE Id <> ?
                        AND (
                            AircraftId = ?
                            OR CrewId = ?
                        )
                        AND Status IN (
                            'LOADING',
                            'IN_FLIGHT',
                            'UNLOADING'
                        )
                        LIMIT 1
                    `, [id, AircraftId, CrewId]);

                    if (active.length) {
                        fail(
                            409,
                            'Літак або екіпаж виконує інший рейс'
                        );
                    }

                    const [maintenance] = await db.execute(`
                        SELECT Id
                        FROM AircraftMaintenance
                        WHERE AircraftId = ?
                        AND (
                            Status = 'IN_PROGRESS'
                            OR (
                                Status = 'PLANNED'
                                AND StartAt <= UTC_TIMESTAMP()
                                AND EndAt > UTC_TIMESTAMP()
                            )
                        )
                        LIMIT 1
                    `, [AircraftId]);

                    if (maintenance.length) {
                        fail(
                            409,
                            'Літак на технічному обслуговуванні'
                        );
                    }

                    if (
                        Number(f.DistanceKm) >
                        Number(plane.FlightRangeKm) ||

                        Number(f.TotalWeightTonnes) >
                        Number(plane.PayloadTonnes) ||

                        Number(f.TotalVolumeM3) >
                        Number(plane.CargoVolumeM3)
                    ) {
                        fail(
                            409,
                            'Дальність або завантаження перевищує можливості літака'
                        );
                    }
                }


                const [result] = await db.execute(`
                    UPDATE Flight
                    SET
                        Status = ?,

                        ActualDeparture = CASE
                            WHEN ? = 'IN_FLIGHT'
                            THEN UTC_TIMESTAMP()
                            ELSE ActualDeparture
                        END,

                        ActualArrival = CASE
                            WHEN ? = 'UNLOADING'
                            THEN UTC_TIMESTAMP()
                            ELSE ActualArrival
                        END

                    WHERE Id = ?
                    AND Status = ?
                    AND (
                        ? <> 'UNLOADING'
                        OR ActualDeparture < UTC_TIMESTAMP()
                    )
                `, [
                    status,
                    status,
                    status,
                    id,
                    f.Status,
                    status
                ]);

                if (!result.affectedRows) {
                    fail(
                        409,
                        'Статус вже змінено або час прибуття некоректний'
                    );
                }


                const cargoStatuses = {
                    IN_FLIGHT: [
                        'WAITING_LOADING',
                        'IN_FLIGHT'
                    ],
                    UNLOADING: [
                        'IN_FLIGHT',
                        'WAITING_UNLOADING'
                    ],
                    COMPLETED: [
                        'WAITING_UNLOADING',
                        'WAITING_CUSTOMER'
                    ]
                };

                if (cargoStatuses[status]) {

                    const [
                        oldCargoStatus,
                        newCargoStatus
                    ] = cargoStatuses[status];

                    const [directCargo] = await db.execute(`
                        SELECT c.Id
                        FROM Cargo c

                        JOIN FlightCargo fc
                            ON fc.CargoId = c.Id

                        LEFT JOIN FlightCargo other
                            ON other.CargoId = c.Id
                            AND other.FlightId <> fc.FlightId

                        WHERE fc.FlightId = ?
                        AND fc.LegOrder = 1
                        AND other.FlightId IS NULL
                        AND c.DepartureAirportId = ?
                        AND c.ArrivalAirportId = ?
                        AND c.Status = ?
                    `, [
                        id,
                        f.DepartureAirportId,
                        f.ArrivalAirportId,
                        oldCargoStatus
                    ]);

                    for (const cargo of directCargo) {
                        await db.execute(`
                            UPDATE Cargo
                            SET Status = ?
                            WHERE Id = ?
                            AND Status = ?
                        `, [
                            newCargoStatus,
                            cargo.Id,
                            oldCargoStatus
                        ]);
                    }
                }

                if (status === 'IN_FLIGHT') {

                    await db.execute(`
                        UPDATE TransportRequest r

                        JOIN Cargo c
                            ON c.RequestId = r.Id

                        JOIN FlightCargo fc
                            ON fc.CargoId = c.Id

                        SET r.Status = 'IN_PROGRESS'

                        WHERE fc.FlightId = ?
                        AND c.Status = 'IN_FLIGHT'
                        AND r.Status IN ('NEW', 'CONFIRMED')
                    `, [id]);

                }
   

                if (status === 'CANCELLED') {

                    const [directCargo] = await db.execute(`
                        SELECT fc.CargoId
                        FROM FlightCargo fc

                        JOIN Cargo c
                            ON c.Id = fc.CargoId

                        LEFT JOIN FlightCargo other
                            ON other.CargoId = c.Id
                            AND other.FlightId <> fc.FlightId

                        WHERE fc.FlightId = ?
                        AND fc.LegOrder = 1
                        AND other.FlightId IS NULL
                        AND c.DepartureAirportId = ?
                        AND c.ArrivalAirportId = ?
                        AND c.Status = 'WAITING_LOADING'
                    `, [
                        id,
                        f.DepartureAirportId,
                        f.ArrivalAirportId
                    ]);

                    for (const cargo of directCargo) {
                        await db.execute(`
                            DELETE FROM FlightCargo
                            WHERE FlightId = ?
                            AND CargoId = ?
                        `, [id, cargo.CargoId]);
                    }
                }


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
                `, [AircraftId]);

                const [planned] = await db.execute(`
                    SELECT Id
                    FROM Flight
                    WHERE AircraftId = ?
                    AND Status = 'PLANNED'
                    LIMIT 1
                `, [AircraftId]);

                const [maintenance] = await db.execute(`
                    SELECT Id
                    FROM AircraftMaintenance
                    WHERE AircraftId = ?
                    AND Status = 'IN_PROGRESS'
                    LIMIT 1
                `, [AircraftId]);

                let aircraftStatus = 'FREE';

                if (active.length) {
                    aircraftStatus = active[0].Status;

                } else if (
                    maintenance.length ||
                    plane.Status === 'MAINTENANCE'
                ) {
                    aircraftStatus = 'MAINTENANCE';

                } else if (planned.length) {
                    aircraftStatus = 'RESERVED';
                }

                await db.execute(`
                    UPDATE Aircraft
                    SET Status = ?
                    WHERE Id = ?
                `, [
                    aircraftStatus,
                    AircraftId
                ]);
            });

            res.json({
                message: 'Статус рейсу оновлено',
                status
            });

        } catch (error) {
            handleError(error, res, next);
        }
    }
);

module.exports = router;