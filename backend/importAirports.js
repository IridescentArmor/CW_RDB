const mysql = require('mysql2/promise');
const { findAirport } = require('./airportLookup');

async function main() {

    if (process.env.MAP_DB_PASSWORD === undefined) {
        throw new Error('Вкажіть пароль MySQL');
    }

    const db = await mysql.createConnection({
        host: '127.0.0.1',
        port: 3306,
        user: 'root',
        password: process.env.MAP_DB_PASSWORD,
        database: 'aircarrier_refactored'
    });

    try {

        const [airports] = await db.execute(`
            SELECT Id, Name, IcaoCode
            FROM Airport
            WHERE Latitude IS NULL
               OR Longitude IS NULL
        `);

        let updated = 0;
        let notFound = 0;

        await db.beginTransaction();

        for (const airport of airports) {

            let result;

            try {

                result = findAirport(
                    airport.IcaoCode
                );

            } catch (error) {

                if (error.httpStatus !== 409) {
                    throw error;
                }

                console.log(
                    'Ambiguous airport:',
                    airport.IcaoCode
                );

                notFound++;
                continue;
            }

            if (!result) {

                console.log(
                    'Not found:',
                    airport.IcaoCode
                );

                notFound++;
                continue;
            }

            await db.execute(`
                UPDATE Airport
                SET Latitude = ?,
                    Longitude = ?
                WHERE Id = ?
            `, [
                result.Latitude,
                result.Longitude,
                airport.Id
            ]);

            console.log(
                'Updated:',
                airport.IcaoCode,
                result.Latitude,
                result.Longitude
            );

            updated++;
        }

        await db.commit();

        console.log('----------------------');
        console.log('Airports updated:', updated);
        console.log('Airports not found:', notFound);

    } catch (error) {

        await db.rollback();
        throw error;

    } finally {

        await db.end();
    }
}

main().catch(error => {

    console.error(error.message);
    process.exitCode = 1;

});