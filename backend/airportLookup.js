const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

let airportsByCode = null;

function readCsv(filename) {

    const file = path.join(__dirname, filename);

    return parse(
        fs.readFileSync(file, 'utf8'),
        {
            columns: true,
            skip_empty_lines: true,
            bom: true
        }
    );
}

function addCode(code, airport) {

    if (!code) return;

    if (!airportsByCode.has(code)) {
        airportsByCode.set(code, []);
    }

    airportsByCode.get(code).push(airport);
}

function loadAirports() {

    const countries = readCsv('countries.csv');
    const airports = readCsv('airports.csv');

    const countryMap = new Map();

    for (const country of countries) {

        countryMap.set(
            country.code,
            country.name
        );
    }

    airportsByCode = new Map();

    let count = 0;

    for (const airport of airports) {

        if (airport.type === 'closed_airport') {
            continue;
        }

        const icao = (airport.icao_code || '')
            .trim()
            .toUpperCase();

        const iata = (airport.iata_code || '')
            .trim()
            .toUpperCase();


        if (!/^[A-Z]{4}$/.test(icao)) {
            continue;
        }

        if (
            !airport.latitude_deg ||
            !airport.longitude_deg
        ) {
            continue;
        }

        const latitude = Number(airport.latitude_deg);
        const longitude = Number(airport.longitude_deg);

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            Math.abs(latitude) > 90 ||
            Math.abs(longitude) > 180
        ) {
            continue;
        }

        const record = {
            Name: airport.name.trim(),
            IcaoCode: icao,

            IataCode: /^[A-Z]{3}$/.test(iata)
                ? iata
                : null,

            City: (airport.municipality || '').trim(),

            Country:
                countryMap.get(airport.iso_country) ||
                airport.iso_country,

            Latitude: latitude,
            Longitude: longitude
        };

        addCode(record.IcaoCode, record);
        addCode(record.IataCode, record);

        count++;
    }

    console.log('Airports loaded:', count);
}

function findAirport(code) {

    if (typeof code !== 'string') {
        return null;
    }

    code = code.trim().toUpperCase();

    if (!/^[A-Z]{3,4}$/.test(code)) {
        return null;
    }

    if (airportsByCode === null) {

        try {
            loadAirports();
        } catch (error) {

            airportsByCode = null;

            console.error(error.message);

            const lookupError = new Error(
                'Не вдалося завантажити довідник аеропортів'
            );

            lookupError.httpStatus = 503;

            throw lookupError;
        }
    }

    const result = airportsByCode.get(code) || [];

    if (result.length > 1) {

        const error = new Error(
            'Знайдено декілька аеропортів. Уточніть код ICAO'
        );

        error.httpStatus = 409;

        throw error;
    }

    return result[0] || null;
}

module.exports = { findAirport };