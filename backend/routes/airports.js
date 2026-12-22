const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');
const { findAirport } = require('../airportLookup');
const createCrudRouter = require('./crud');

const {
    fail,
    positiveId,
    validText,
    route
} = require('./cargoHelpers');

const router = express.Router();

const users = [
    'admin',
    'reader',
    'writer',
    'operator'
];

const writers = ['admin', 'writer', 'operator'];
const editors = ['admin', 'operator'];


router.get('/lookup/:code', allowRoles(users), route(
    async (req, res) => {

        const airport = findAirport(req.params.code);

        if (!airport) {
            fail(
                404,
                'Аеропорт з таким кодом не знайдено'
            );
        }

        res.json(airport);
    }
));


function getValues(body) {

    body = body || {};

    const code =
        body.Code ||
        body.IcaoCode ||
        body.IataCode;

    const airport = findAirport(code);

    if (!airport) {
        fail(400, 'Аеропорт не знайдено у довіднику');
    }

    const city = airport.City || body.City;

    if (
        !validText(airport.Name, 150) ||
        !validText(city, 100) ||
        !validText(airport.Country, 100)
    ) {
        fail(
            400,
            'Перевірте назву, місто та країну аеропорту'
        );
    }

    return [
        airport.Name,
        airport.IcaoCode,
        city.trim(),
        airport.Country,
        airport.IataCode,
        airport.Latitude,
        airport.Longitude
    ];
}


router.post('/', allowRoles(writers), route(
    async (req, res) => {

        const values = getValues(req.body);

        const result = await query(req, `
            INSERT INTO Airport (
                Name,
                IcaoCode,
                City,
                Country,
                IataCode,
                Latitude,
                Longitude
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, values);

        console.log(
            'Airport created:',
            values[1],
            'Coordinates:',
            values[5],
            values[6]
        );

        res.status(201).json({

            message: 'Аеропорт додано на карту',

            id: result.insertId,

            airport: {
                Id: result.insertId,
                Name: values[0],
                IcaoCode: values[1],
                City: values[2],
                Country: values[3],
                IataCode: values[4],
                Latitude: values[5],
                Longitude: values[6]
            }
        });
    }
));


router.put('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID аеропорту');
        }

        const values = getValues(req.body);

        const result = await query(req, `
            UPDATE Airport
            SET
                Name = ?,
                IcaoCode = ?,
                City = ?,
                Country = ?,
                IataCode = ?,
                Latitude = ?,
                Longitude = ?
            WHERE Id = ?
        `, [...values, id]);

        if (!result.affectedRows) {

            const existing = await query(req, `
                SELECT Id
                FROM Airport
                WHERE Id = ?
            `, [id]);

            if (!existing.length) {
                fail(404, 'Аеропорт не знайдено');
            }
        }

        res.json({
            message: 'Аеропорт та координати оновлено'
        });
    }
));



router.use(createCrudRouter('Airport', [
    'Name',
    'IcaoCode',
    'IataCode',
    'City',
    'Country'
]));

module.exports = router;