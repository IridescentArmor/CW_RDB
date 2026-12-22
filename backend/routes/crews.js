const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');
const createCrudRouter = require('./crud');

const router = express.Router();

router.get('/', allowRoles([
    'admin', 'reader', 'operator'
]), async (req, res, next) => {

    try {

        const crews = await query(req, `
            SELECT
                c.Id,
                c.Name,

                (
                    SELECT f.FlightNumber
                    FROM Flight f
                    WHERE f.CrewId = c.Id
                    AND f.Status IN (
                        'LOADING',
                        'IN_FLIGHT',
                        'UNLOADING'
                    )
                    ORDER BY f.ScheduledDeparture DESC, f.Id DESC
                    LIMIT 1
                ) AS ActiveFlight,

                (
                    SELECT f.Status
                    FROM Flight f
                    WHERE f.CrewId = c.Id
                    AND f.Status IN (
                        'LOADING',
                        'IN_FLIGHT',
                        'UNLOADING'
                    )
                    ORDER BY f.ScheduledDeparture DESC, f.Id DESC
                    LIMIT 1
                ) AS ActiveFlightStatus

            FROM Crew c
            ORDER BY c.Id
        `);

        const members = await query(req, `
            SELECT *
            FROM CrewMember
            ORDER BY FullName
        `);

        for (const crew of crews) {

            crew.Members = members.filter(member =>
                Number(member.CrewId) === Number(crew.Id)
            );

            crew.MemberCount = crew.Members.length;
        }

        res.json(crews);

    } catch (error) {
        next(error);
    }

});


router.use(createCrudRouter('Crew', [
    'Name'
]));

module.exports = router;