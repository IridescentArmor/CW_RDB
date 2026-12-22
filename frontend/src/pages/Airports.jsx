import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function Airports({ user }) {

    const [records, setRecords] = useState([]);
    const [search, setSearch] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [code, setCode] = useState('');
    const [airport, setAirport] = useState(null);
    const [city, setCity] = useState('');

    const [lookingUp, setLookingUp] = useState(false);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState('');
    const [lookupError, setLookupError] = useState('');
    const [message, setMessage] = useState('');

    const canRead = user.role !== 'writer';
    const canAdd = user.role !== 'reader';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';


    const loadRecords = useCallback(async () => {

        if (!canRead) return;

        try {

            const result = await api('/airports');

            setRecords(result);

        } catch (error) {
            setError(error.message);
        }

    }, [canRead]);

    useEffect(() => {
        loadRecords();
    }, [loadRecords]);


    useEffect(() => {

        if (
            !showForm ||
            !/^[A-Z]{3,4}$/.test(code)
        ) {
            setLookingUp(false);
            return;
        }

        let active = true;

        setLookingUp(true);

        const timer = setTimeout(async () => {

            try {

                const result = await api(
                    '/airports/lookup/' + code
                );

                if (!active) return;

                setAirport(result);

                setCity(old =>
                    result.City || old
                );

                setLookupError('');

            } catch (error) {

                if (!active) return;

                setAirport(null);
                setLookupError(error.message);

            } finally {

                if (active) {
                    setLookingUp(false);
                }
            }

        }, 500);

        return () => {
            active = false;
            clearTimeout(timer);
        };

    }, [code, showForm]);


    function changeCode(event) {

        const value = event.target.value
            .toUpperCase()
            .replace(/[^A-Z]/g, '')
            .slice(0, 4);

        setCode(value);
        setAirport(null);
        setCity('');
        setLookupError('');
        setError('');
    }


    function openAdd() {

        setEditingId(null);
        setCode('');
        setAirport(null);
        setCity('');
        setError('');
        setLookupError('');
        setMessage('');
        setShowForm(true);
    }


    function openEdit(record) {

        setEditingId(record.Id);
        setAirport(null);
        setCode(record.IcaoCode);
        setCity(record.City);
        setError('');
        setLookupError('');
        setMessage('');
        setShowForm(true);

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    }


    async function saveAirport(event) {

        event.preventDefault();

        if (!airport || lookingUp || saving) {
            return;
        }

        setError('');
        setMessage('');
        setSaving(true);

        try {

            const data = {
                Code: airport.IcaoCode,
                City: city
            };

            if (editingId !== null) {

                await api(
                    '/airports/' + editingId,
                    'PUT',
                    data
                );

                setMessage(
                    'Дані та координати аеропорту оновлено'
                );

            } else {

                await api(
                    '/airports',
                    'POST',
                    data
                );

                setMessage(
                    'Аеропорт успішно додано. ' +
                    'Координати збережено в базі даних.'
                );
            }

            setShowForm(false);
            setEditingId(null);

            await loadRecords();

        } catch (error) {
            setError(error.message);

        } finally {
            setSaving(false);
        }
    }


    async function deleteAirport(id) {

        if (!confirm('Видалити аеропорт?')) {
            return;
        }

        setError('');
        setMessage('');

        try {

            await api(
                '/airports/' + id,
                'DELETE'
            );

            setMessage('Аеропорт видалено');

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }


    function hasCoordinates(record) {

        return (
            record.Latitude != null &&
            record.Longitude != null &&
            Number.isFinite(Number(record.Latitude)) &&
            Number.isFinite(Number(record.Longitude))
        );
    }

    const mappedCount = records.filter(
        hasCoordinates
    ).length;


    const filteredRecords = records.filter(record => {

        const values = [
            record.Name,
            record.IcaoCode,
            record.IataCode,
            record.City,
            record.Country
        ];

        return values.some(value =>
            String(value || '')
                .toLowerCase()
                .includes(search.toLowerCase())
        );
    });

    return (
        <div>

            <div className="page-heading">

                <div>

                    <h1>Аеропорти</h1>

                    <p className="muted">
                        Довідник аеропортів та географічних даних
                    </p>

                </div>

                {canAdd && (
                    <button onClick={openAdd}>
                        + Додати аеропорт
                    </button>
                )}

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            {message && (
                <p className="success-message">
                    {message}
                </p>
            )}

            {/* Форма добавления */}

            {showForm && (

                <div className="panel crud-form">

                    <h2>
                        {editingId !== null
                            ? 'Редагування аеропорту'
                            : 'Додавання аеропорту'}
                    </h2>

                    <p className="muted">
                        Введіть код ICAO або IATA.
                        Інші дані заповнюються автоматично.
                    </p>

                    <form onSubmit={saveAirport}>

                        <label>

                            Код ICAO або IATA

                            <input
                                className="airport-code-input"
                                value={code}
                                onChange={changeCode}
                                placeholder="LHR або EGLL"
                                maxLength={4}
                                disabled={saving}
                                autoFocus
                                required
                            />

                        </label>

                        {lookingUp && (
                            <p className="muted">
                                Пошук аеропорту...
                            </p>
                        )}

                        {lookupError && (
                            <p className="error">
                                {lookupError}
                            </p>
                        )}

                        {airport && !lookingUp && (

                            <div className="airport-found">

                                <div className="airport-found-heading">

                                    <span>✓ Аеропорт знайдено</span>

                                    <strong>
                                        {airport.IataCode ||
                                            airport.IcaoCode}
                                    </strong>

                                </div>

                                <h2>{airport.Name}</h2>

                                <div className="form-grid">

                                    <label>

                                        Назва аеропорту

                                        <input
                                            value={airport.Name}
                                            readOnly
                                        />

                                    </label>

                                    <label>

                                        Код ICAO

                                        <input
                                            value={airport.IcaoCode}
                                            readOnly
                                        />

                                    </label>

                                    <label>

                                        Код IATA

                                        <input
                                            value={airport.IataCode || ''}
                                            readOnly
                                        />

                                    </label>

                                    <label>

                                        Місто

                                        <input
                                            value={city}
                                            onChange={e =>
                                                setCity(e.target.value)
                                            }
                                            readOnly={Boolean(airport.City)}
                                            maxLength={100}
                                            required
                                        />

                                    </label>

                                    <label>

                                        Країна

                                        <input
                                            value={airport.Country}
                                            readOnly
                                        />

                                    </label>

                                    <label>

                                        Географічна широта

                                        <input
                                            value={airport.Latitude}
                                            readOnly
                                        />

                                    </label>

                                    <label>

                                        Географічна довгота

                                        <input
                                            value={airport.Longitude}
                                            readOnly
                                        />

                                    </label>

                                </div>

                                <p className="airport-coordinate-info">

                                    📍 Координати будуть автоматично
                                    збережені в базі даних.

                                </p>

                            </div>

                        )}

                        <div className="form-actions">

                            <button
                                type="submit"
                                disabled={
                                    !airport ||
                                    lookingUp ||
                                    saving
                                }
                            >

                                {saving
                                    ? 'Збереження...'
                                    : 'Зберегти аеропорт'}

                            </button>

                            <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setShowForm(false)}
                                disabled={saving}
                            >
                                Скасувати
                            </button>

                        </div>

                    </form>

                </div>

            )}

            {/* Статистика */}

            {canRead && (

                <>

                    <div className="request-stats">

                        <div className="request-stat">
                            <span>Усього аеропортів</span>
                            <strong>{records.length}</strong>
                        </div>

                        <div className="request-stat">
                            <span>На карті</span>
                            <strong>{mappedCount}</strong>
                        </div>

                        <div className="request-stat">
                            <span>Без координат</span>
                            <strong>
                                {records.length - mappedCount}
                            </strong>
                        </div>

                    </div>

                    <div className="panel">

                        <div className="table-toolbar">

                            <input
                                value={search}
                                onChange={e =>
                                    setSearch(e.target.value)
                                }
                                placeholder="Назва, ICAO, IATA, місто..."
                            />

                            <button
                                className="secondary-button"
                                onClick={loadRecords}
                            >
                                Оновити
                            </button>

                            <Link
                                className="request-link"
                                to="/map"
                            >
                                Відкрити карту
                            </Link>

                        </div>

                        <div className="table-wrapper">

                            <table>

                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Назва</th>
                                        <th>ICAO</th>
                                        <th>IATA</th>
                                        <th>Місто</th>
                                        <th>Країна</th>
                                        <th>Координати</th>
                                        <th>Карта</th>

                                        {canEdit && <th>Дії</th>}
                                    </tr>
                                </thead>

                                <tbody>

                                    {filteredRecords.map(a => (

                                        <tr key={a.Id}>

                                            <td>{a.Id}</td>
                                            <td>{a.Name}</td>

                                            <td>
                                                <strong>
                                                    {a.IcaoCode}
                                                </strong>
                                            </td>

                                            <td>{a.IataCode || '—'}</td>
                                            <td>{a.City}</td>
                                            <td>{a.Country}</td>

                                            <td>

                                                {hasCoordinates(a)
                                                    ? Number(a.Latitude)
                                                        .toFixed(4) +
                                                        ', ' +
                                                        Number(a.Longitude)
                                                        .toFixed(4)
                                                    : '—'}

                                            </td>

                                            <td>

                                                <span className={
                                                    'request-status ' +

                                                    (
                                                        hasCoordinates(a)
                                                            ? 'COMPLETED'
                                                            : 'CANCELLED'
                                                    )
                                                }>

                                                    {hasCoordinates(a)
                                                        ? 'На карті'
                                                        : 'Без координат'}

                                                </span>

                                            </td>

                                            {canEdit && (

                                                <td>

                                                    <div className="table-actions">

                                                        <button
                                                            className="edit-button"
                                                            onClick={() =>
                                                                openEdit(a)
                                                            }
                                                        >
                                                            Редагувати
                                                        </button>

                                                        <button
                                                            className="delete-button"
                                                            onClick={() =>
                                                                deleteAirport(a.Id)
                                                            }
                                                        >
                                                            Видалити
                                                        </button>

                                                    </div>

                                                </td>

                                            )}

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                            {filteredRecords.length === 0 && (
                                <p className="empty">
                                    Аеропорти відсутні
                                </p>
                            )}

                        </div>

                    </div>

                </>

            )}

            {!canRead && (
                <div className="panel">
                    Ви можете додавати нові аеропорти.
                    Перегляд існуючих записів недоступний.
                </div>
            )}

        </div>
    );
}