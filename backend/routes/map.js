const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');
const { route } = require('./cargoHelpers');

const router = express.Router();

router.get('/', allowRoles([
    'admin', 'reader', 'operator'
]), route(async (req, res) => {

    const airports = await query(req, `
        SELECT
            Id,
            Name,
            IataCode,
            IcaoCode,
            City,
            Country,
            Latitude,
            Longitude
        FROM Airport
        ORDER BY City
    `);

    const flights = await query(req, `
        SELECT
            f.*,
            t.Name AS AircraftType,
            a.RegistrationNumber,
            cr.Name AS CrewName,

            (
                SELECT COUNT(*)
                FROM FlightCargo fc
                WHERE fc.FlightId = f.Id
            ) AS CargoCount

        FROM Flight f

        JOIN Aircraft a
            ON a.Id = f.AircraftId

        JOIN AircraftType t
            ON t.Id = a.TypeId

        JOIN Crew cr
            ON cr.Id = f.CrewId

        ORDER BY f.ScheduledDeparture DESC, f.Id DESC
    `);

    const aircraft = await query(req, `
        SELECT
            a.Id,
            a.RegistrationNumber,
            a.Status,
            t.Name AS AircraftType,

            CASE

                WHEN active.Status = 'IN_FLIGHT'
                    THEN NULL

                WHEN active.Status = 'LOADING'
                    THEN active.DepartureAirportId

                WHEN active.Status = 'UNLOADING'
                    THEN active.ArrivalAirportId

                ELSE COALESCE(
                    lastFlight.ArrivalAirportId,
                    a.BaseAirportId
                )

            END AS CurrentAirportId,

            CASE

                WHEN active.Id IS NOT NULL
                    THEN 'ACTIVE_FLIGHT'

                WHEN lastFlight.Id IS NOT NULL
                    THEN 'LAST_ARRIVAL'

                ELSE 'BASE'

            END AS LocationSource

        FROM Aircraft a

        JOIN AircraftType t
            ON t.Id = a.TypeId

        LEFT JOIN Flight active
            ON active.Id = (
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

        LEFT JOIN Flight lastFlight
            ON lastFlight.Id = (
                SELECT f.Id
                FROM Flight f
                WHERE f.AircraftId = a.Id
                AND f.ActualArrival IS NOT NULL
                AND f.Status IN (
                    'COMPLETED',
                    'UNLOADING'
                )
                ORDER BY f.ActualArrival DESC, f.Id DESC
                LIMIT 1
            )
    `);

    res.json({
        airports,
        flights,
        aircraft,
        serverTime: Date.now()
    });

}));

module.exports = router;