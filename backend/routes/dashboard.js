const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');
const { route } = require('./cargoHelpers');

const router = express.Router();

const readers = ['admin', 'reader', 'operator'];

router.get('/', allowRoles(readers), route(
    async (req, res) => {


        const [stats] = await query(req, `
            SELECT
                (SELECT COUNT(*) FROM Customer) AS customers,
                (SELECT COUNT(*) FROM Airport) AS airports,
                (SELECT COUNT(*) FROM Crew) AS crews,
                (SELECT COUNT(*) FROM Flight) AS flights,
                (SELECT COUNT(*) FROM Cargo) AS cargo,
                (SELECT COUNT(*) FROM Aircraft) AS aircraft,
                (SELECT COUNT(*) FROM TransportRequest) AS requests,

                (
                    SELECT COUNT(*)
                    FROM Aircraft
                    WHERE Status = 'FREE'
                ) AS freeAircraft,

                (
                    SELECT COUNT(*)
                    FROM Flight
                    WHERE Status IN (
                        'LOADING',
                        'IN_FLIGHT',
                        'UNLOADING'
                    )
                ) AS activeFlights,

                (
                    SELECT COUNT(*)
                    FROM Cargo
                    WHERE Status = 'DELIVERED'
                ) AS deliveredCargo,

                (
                    SELECT COUNT(*)
                    FROM TransportRequest
                    WHERE Status = 'COMPLETED'
                ) AS completedRequests
        `);


        const flightStatuses = await query(req, `
            SELECT Status, COUNT(*) AS Total
            FROM Flight
            GROUP BY Status
        `);


        const requestStatuses = await query(req, `
            SELECT Status, COUNT(*) AS Total
            FROM TransportRequest
            GROUP BY Status
        `);


        const aircraftStatuses = await query(req, `
            SELECT Status, COUNT(*) AS Total
            FROM Aircraft
            GROUP BY Status
        `);


        const flights = await query(req, `
            SELECT
                f.Id,
                f.FlightNumber,
                f.Status,
                f.ScheduledDeparture,
                f.ScheduledArrival,
                f.ActualDeparture,
                f.ActualArrival,

                COALESCE(
                    dep.IataCode,
                    dep.IcaoCode
                ) AS Departure,

                COALESCE(
                    arr.IataCode,
                    arr.IcaoCode
                ) AS Arrival,

                a.RegistrationNumber,
                t.Name AS AircraftType,
                cr.Name AS CrewName,

                f.DistanceKm,
                f.TotalWeightTonnes,
                f.TotalVolumeM3,

                ROUND(
                    f.TotalWeightTonnes /
                    NULLIF(a.PayloadTonnes, 0) * 100,
                    2
                ) AS WeightLoad,

                ROUND(
                    f.TotalVolumeM3 /
                    NULLIF(a.CargoVolumeM3, 0) * 100,
                    2
                ) AS VolumeLoad,

                ROUND(
                    f.TotalWeightTonnes *
                    f.DistanceKm *
                    a.CostPerTonneKm,
                    2
                ) AS FlightCost

            FROM Flight f

            JOIN Aircraft a
                ON a.Id = f.AircraftId

            JOIN AircraftType t
                ON t.Id = a.TypeId

            JOIN Crew cr
                ON cr.Id = f.CrewId

            JOIN Airport dep
                ON dep.Id = f.DepartureAirportId

            JOIN Airport arr
                ON arr.Id = f.ArrivalAirportId

            ORDER BY f.ScheduledDeparture DESC, f.Id DESC
        `);


        const overdueCargo = await query(req, `
            SELECT
                c.Id,
                c.Name,
                c.Status,
                c.WeightTonnes,
                c.VolumeM3,
                c.DeliveryDeadline,

                r.RequestNumber,

                customer.Name AS CustomerName,

                COALESCE(
                    dep.IataCode,
                    dep.IcaoCode
                ) AS Departure,

                COALESCE(
                    arr.IataCode,
                    arr.IcaoCode
                ) AS Arrival,

                TIMESTAMPDIFF(
                    MINUTE,
                    c.DeliveryDeadline,
                    UTC_TIMESTAMP()
                ) AS OverdueMinutes,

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

            JOIN Customer customer
                ON customer.Id = r.CustomerId

            JOIN Airport dep
                ON dep.Id = c.DepartureAirportId

            JOIN Airport arr
                ON arr.Id = c.ArrivalAirportId

            WHERE c.DeliveryDeadline < UTC_TIMESTAMP()

            AND c.Status <> 'DELIVERED'

            AND r.Status IN (
                'CONFIRMED',
                'IN_PROGRESS'
            )

            ORDER BY c.DeliveryDeadline ASC
        `);


        const completedRequests = await query(req, `
            SELECT
                r.Id,
                r.RequestNumber,
                r.CreatedAt,
                r.Status,

                customer.Name AS CustomerName,

                COUNT(c.Id) AS CargoCount,

                COALESCE(
                    SUM(c.WeightTonnes),
                    0
                ) AS TotalWeight,

                COALESCE(
                    SUM(c.VolumeM3),
                    0
                ) AS TotalVolume

            FROM TransportRequest r

            JOIN Customer customer
                ON customer.Id = r.CustomerId

            LEFT JOIN Cargo c
                ON c.RequestId = r.Id

            WHERE r.Status = 'COMPLETED'

            GROUP BY
                r.Id,
                r.RequestNumber,
                r.CreatedAt,
                r.Status,
                customer.Name

            ORDER BY r.CreatedAt DESC
        `);



        const aircraft = await query(req, `
            SELECT
                a.Id,
                a.RegistrationNumber,
                a.Status,
                a.TypeId,

                t.Name AS AircraftType,

                t.ParentTypeId,

                parent.Name AS AircraftGroup,

                COALESCE(
                    base.IataCode,
                    base.IcaoCode
                ) AS BaseAirport,

                a.PayloadTonnes,
                a.CargoVolumeM3,
                a.FlightRangeKm,
                a.CostPerTonneKm,
                a.EntryIntoServiceDate,

                TIMESTAMPDIFF(
                    YEAR,
                    a.EntryIntoServiceDate,
                    UTC_DATE()
                ) AS ServiceYears,

                (
                    SELECT COUNT(*)
                    FROM Flight f
                    WHERE f.AircraftId = a.Id
                    AND f.Status = 'COMPLETED'
                ) AS CompletedFlights,

                (
                    SELECT COALESCE(
                        SUM(f.DistanceKm),
                        0
                    )
                    FROM Flight f
                    WHERE f.AircraftId = a.Id
                    AND f.Status = 'COMPLETED'
                ) AS TotalDistanceKm

            FROM Aircraft a

            JOIN AircraftType t
                ON t.Id = a.TypeId

            LEFT JOIN AircraftType parent
                ON parent.Id = t.ParentTypeId

            JOIN Airport base
                ON base.Id = a.BaseAirportId

            ORDER BY a.RegistrationNumber
        `);


        const [finance] = await query(req, `
            SELECT
                COALESCE(
                    SUM(
                        CASE
                            WHEN f.Status = 'COMPLETED'
                            THEN ROUND(
                                f.TotalWeightTonnes *
                                f.DistanceKm *
                                a.CostPerTonneKm,
                                2
                            )
                            ELSE 0
                        END
                    ),
                    0
                ) AS CompletedCost,

                COALESCE(
                    SUM(
                        CASE
                            WHEN f.Status = 'PLANNED'
                            THEN ROUND(
                                f.TotalWeightTonnes *
                                f.DistanceKm *
                                a.CostPerTonneKm,
                                2
                            )
                            ELSE 0
                        END
                    ),
                    0
                ) AS PlannedCost,

                COALESCE(
                    SUM(
                        CASE
                            WHEN f.Status = 'COMPLETED'
                            THEN f.TotalWeightTonnes
                            ELSE 0
                        END
                    ),
                    0
                ) AS TransportedWeight,

                COALESCE(
                    SUM(
                        CASE
                            WHEN f.Status = 'COMPLETED'
                            THEN f.DistanceKm
                            ELSE 0
                        END
                    ),
                    0
                ) AS CompletedDistance,

                COALESCE(
                    ROUND(
                        SUM(
                            CASE
                                WHEN f.Status = 'COMPLETED'
                                THEN f.TotalWeightTonnes
                                ELSE 0
                            END
                        ) /
                        NULLIF(
                            SUM(
                                CASE
                                    WHEN f.Status = 'COMPLETED'
                                    THEN a.PayloadTonnes
                                    ELSE 0
                                END
                            ),
                            0
                        ) * 100,
                        2
                    ),
                    0
                ) AS FleetLoad

            FROM Flight f

            JOIN Aircraft a
                ON a.Id = f.AircraftId
        `);

        res.json({

            ...stats,

            overdueCount: overdueCargo.length,

            flightStatuses,
            requestStatuses,
            aircraftStatuses,

            flightReport: flights,

            overdueCargo,
            completedRequestReport: completedRequests,

            aircraftReport: aircraft,

            finance,

            updatedAt: new Date().toISOString()

        });
    }
));

module.exports = router;