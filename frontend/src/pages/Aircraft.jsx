import { useEffect, useState } from 'react';
import { api } from '../api';
import CrudPage from '../components/CrudPage';
import AircraftState from '../components/AircraftState';

export default function Aircraft({ user }) {

    const [types, setTypes] = useState([]);
    const [airports, setAirports] = useState([]);
    const [error, setError] = useState('');

    const canRead = user.role !== 'writer';

    useEffect(() => {

        if (canRead) {

            Promise.all([
                api('/aircraft-types'),
                api('/airports')
            ])
                .then(([typeData, airportData]) => {

                    setTypes(typeData);
                    setAirports(airportData);

                })
                .catch(error => {

                    setError(error.message);

                });

        }

    }, [canRead]);


    const categories = types.filter(
        type => type.ParentTypeId == null
    );


    const models = types.filter(
        type => type.ParentTypeId != null
    );


    const modelGroups = categories.map(category => ({

        label: category.Name,

        options: models
            .filter(model =>
                Number(model.ParentTypeId) ===
                Number(category.Id)
            )
            .map(model => ({
                value: model.Id,
                label: model.Name
            }))

    })).filter(group => group.options.length > 0);

    const fields = [
        {
            name: 'TypeId',
            label: 'Модель літака',
            type: 'number',
            min: 1,

            options: canRead
                ? models.map(model => ({
                    value: model.Id,
                    label: model.Name
                }))
                : undefined,

            optionGroups: canRead
                ? modelGroups
                : undefined
        },
        {
            name: 'BaseAirportId',
            label: 'Аеропорт базування',
            type: 'number',
            min: 1,

            options: canRead
                ? airports.map(airport => ({
                    value: airport.Id,
                    label:
                        (airport.IataCode || airport.IcaoCode) +
                        ' — ' +
                        airport.City
                }))
                : undefined
        },
        {
            name: 'RegistrationNumber',
            label: 'Реєстраційний номер',
            maxLength: 20
        },
        {
            name: 'PayloadTonnes',
            label: 'Вантажопідйомність (т)',
            type: 'number',
            min: 0.001,
            step: 0.001
        },
        {
            name: 'CargoVolumeM3',
            label: "Об'єм вантажного відсіку (м³)",
            type: 'number',
            min: 0.001,
            step: 0.001
        },
        {
            name: 'FlightRangeKm',
            label: 'Дальність польоту (км)',
            type: 'number',
            min: 0.01,
            step: 0.01
        },
        {
            name: 'CostPerTonneKm',
            label: 'Вартість тонно-кілометра',
            type: 'number',
            min: 0.0001,
            step: 0.0001
        },
        {
            name: 'EntryIntoServiceDate',
            label: 'Дата введення в експлуатацію',
            type: 'date'
        },
        {
            name: 'Status',
            label: 'Статус',

            options: [
                {
                    value: 'FREE',
                    label: 'Вільний'
                },
                {
                    value: 'RESERVED',
                    label: 'Зарезервований'
                },
                {
                    value: 'LOADING',
                    label: 'Завантаження'
                },
                {
                    value: 'IN_FLIGHT',
                    label: 'У польоті'
                },
                {
                    value: 'UNLOADING',
                    label: 'Розвантаження'
                },
                {
                    value: 'MAINTENANCE',
                    label: 'Технічне обслуговування'
                }
            ]
        }
    ];

    return (
        <div>

            {canRead && <AircraftState />}

            {error && (
                <p className="error">{error}</p>
            )}

            <CrudPage
                title="Літальні апарати"
                endpoint="/aircraft"
                fields={fields}
                user={user}
            />

        </div>
    );
}