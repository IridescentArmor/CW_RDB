import { useEffect, useState } from 'react';
import { api } from '../api';
import './aircarrier-flights.css';

const statuses = {
    FREE: 'Вільний',
    RESERVED: 'Зарезервований',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    MAINTENANCE: 'Обслуговування'
};

export default function AircraftState() {

    const [records, setRecords] = useState([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    async function load() {

        setLoading(true);
        setError('');

        try {
            const result = await api('/flights/aircraft-state');

            setRecords(result);

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {

        let cancelled = false;

        api('/flights/aircraft-state')
            .then(result => {

                if (!cancelled) {
                    setRecords(result);
                    setLoading(false);
                }
            })
            .catch(error => {

                if (!cancelled) {
                    setError(error.message);
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };

    }, []);

    return (
        <section className="ac-fleet">

            <div className="ac-flight-heading">

                <h2>Стан авіапарку</h2>

                <button
                    type="button"
                    onClick={load}
                    disabled={loading}
                >
                    Оновити
                </button>

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            {loading && (
                <p>Завантаження...</p>
            )}

            {!loading && !error && !records.length && (
                <p>Літаки відсутні</p>
            )}

            <div className="ac-fleet-grid">

                {records.map(a => {

                    const status =
                        a.ActiveFlightStatus || a.Status;

                    return (
                        <article
                            className="ac-fleet-card"
                            key={a.Id}
                        >

                            <span className={
                                'ac-fleet-status ' + status
                            }>
                                {statuses[status] || status}
                            </span>

                            <h3>{a.AircraftType}</h3>

                            <p>{a.RegistrationNumber}</p>

                            <p>
                                <strong>
                                    Місцеположення:
                                </strong>

                                {' '}

                                {a.AircraftLocation}
                            </p>

                            <small>
                                {a.LocationSource}
                            </small>

                            {a.ActiveFlight && (
                                <p>
                                    Активний рейс:
                                    {' '}
                                    {a.ActiveFlight}
                                </p>
                            )}

                            {a.ActiveFlightStatus &&
                                a.ActiveFlightStatus !== a.Status && (

                                    <p className="error">

                                        Статус у БД:
                                        {' '}

                                        {statuses[a.Status] || a.Status}.

                                        Потребує синхронізації.

                                    </p>
                                )
                            }

                        </article>
                    );
                })}

            </div>

        </section>
    );
}