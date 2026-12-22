import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

const statuses = {
    PLANNED: 'Заплановано',
    IN_PROGRESS: 'Виконується',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано'
};

const emptyForm = {
    AircraftId: '',
    StartAt: '',
    EndAt: '',
    Description: ''
};

export default function Maintenance({ user }) {

    const [records, setRecords] = useState([]);
    const [aircraft, setAircraft] = useState([]);

    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [showForm, setShowForm] = useState(false);

    const [filter, setFilter] = useState('');
    const [search, setSearch] = useState('');

    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const canRead = user.role !== 'writer';
    const canAdd = user.role !== 'reader';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';

    const loadRecords = useCallback(async () => {

        if (!canRead) return;

        try {

            const [maintenance, planes] = await Promise.all([
                api('/maintenance'),
                api('/flights/aircraft-state')
            ]);

            setRecords(maintenance);
            setAircraft(planes);

        } catch (error) {
            setError(error.message);
        }

    }, [canRead]);

    useEffect(() => {
        loadRecords();
    }, [loadRecords]);

    function openAdd() {

        setForm(emptyForm);
        setEditingId(null);
        setError('');
        setMessage('');
        setShowForm(true);
    }

    function openEdit(record) {

        setForm({
            AircraftId: String(record.AircraftId),

            StartAt: record.StartAt
                .replace(' ', 'T')
                .slice(0, 16),

            EndAt: record.EndAt
                .replace(' ', 'T')
                .slice(0, 16),

            Description: record.Description || ''
        });

        setEditingId(record.Id);
        setError('');
        setMessage('');
        setShowForm(true);
    }

    function change(event) {

        const { name, value } = event.target;

        setForm(old => ({
            ...old,
            [name]: value
        }));
    }

    async function save(event) {

        event.preventDefault();

        setError('');
        setMessage('');

        if (form.EndAt <= form.StartAt) {
            setError(
                'Час завершення повинен бути пізніше часу початку'
            );
            return;
        }

        try {

            if (editingId !== null) {

                await api(
                    '/maintenance/' + editingId,
                    'PUT',
                    form
                );

                setMessage('Обслуговування оновлено');

            } else {

                await api(
                    '/maintenance',
                    'POST',
                    form
                );

                setMessage('Обслуговування заплановано');
            }

            setShowForm(false);
            setEditingId(null);

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }

    async function changeStatus(id, status) {

        if (!confirm('Змінити статус обслуговування?')) {
            return;
        }

        setError('');
        setMessage('');

        try {

            await api(
                '/maintenance/' + id + '/status',
                'PATCH',
                { status }
            );

            setMessage('Статус успішно оновлено');

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }

    const filteredRecords = records.filter(record =>

        (
            !filter ||
            record.Status === filter
        ) &&

        (
            record.RegistrationNumber
                .toLowerCase()
                .includes(search.toLowerCase()) ||

            record.AircraftType
                .toLowerCase()
                .includes(search.toLowerCase()) ||

            String(record.Description || '')
                .toLowerCase()
                .includes(search.toLowerCase())
        )
    );

    return (
        <div>

            <div className="page-heading">

                <div>

                    <h1>Технічне обслуговування</h1>

                    <p className="muted">
                        Планування та контроль обслуговування авіапарку
                    </p>

                </div>

                {canAdd && (
                    <button onClick={openAdd}>
                        + Запланувати обслуговування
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

            {showForm && (

                <div className="panel crud-form">

                    <h2>
                        {editingId !== null
                            ? 'Редагування обслуговування'
                            : 'Нове обслуговування'}
                    </h2>

                    <form onSubmit={save}>

                        <div className="form-grid">

                            <label>

                                Літальний апарат

                                {canRead ? (

                                    <select
                                        name="AircraftId"
                                        value={form.AircraftId}
                                        onChange={change}
                                        disabled={editingId !== null}
                                        required
                                    >

                                        <option value="">
                                            Оберіть літак
                                        </option>

                                        {aircraft.map(a => (

                                            <option
                                                key={a.Id}
                                                value={a.Id}
                                            >
                                                {a.RegistrationNumber}
                                                {' — '}
                                                {a.AircraftType}
                                            </option>

                                        ))}

                                    </select>

                                ) : (

                                    <input
                                        type="number"
                                        name="AircraftId"
                                        value={form.AircraftId}
                                        onChange={change}
                                        min={1}
                                        required
                                    />

                                )}

                            </label>

                            <label>

                                Початок обслуговування (UTC)

                                <input
                                    type="datetime-local"
                                    name="StartAt"
                                    value={form.StartAt}
                                    onChange={change}
                                    required
                                />

                            </label>

                            <label>

                                Завершення обслуговування (UTC)

                                <input
                                    type="datetime-local"
                                    name="EndAt"
                                    value={form.EndAt}
                                    onChange={change}
                                    required
                                />

                            </label>

                            <label>

                                Опис робіт

                                <textarea
                                    name="Description"
                                    value={form.Description}
                                    onChange={change}
                                    rows={4}
                                    maxLength={500}
                                    placeholder="Планова перевірка двигунів..."
                                />

                            </label>

                        </div>

                        <div className="form-actions">

                            <button type="submit">
                                Зберегти
                            </button>

                            <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setShowForm(false)}
                            >
                                Скасувати
                            </button>

                        </div>

                    </form>

                </div>
            )}

            {canRead ? (

                <>

                    <div className="request-stats">

                        {Object.entries(statuses).map(
                            ([key, label]) => (

                                <div
                                    className="request-stat"
                                    key={key}
                                >

                                    <span>{label}</span>

                                    <strong>
                                        {records.filter(
                                            m => m.Status === key
                                        ).length}
                                    </strong>

                                </div>

                            )
                        )}

                    </div>

                    <div className="table-toolbar">

                        <input
                            placeholder="Модель, номер або опис..."
                            value={search}
                            onChange={e =>
                                setSearch(e.target.value)
                            }
                        />

                        <select
                            value={filter}
                            onChange={e =>
                                setFilter(e.target.value)
                            }
                        >

                            <option value="">
                                Усі статуси
                            </option>

                            {Object.entries(statuses).map(
                                ([key, label]) => (

                                    <option
                                        key={key}
                                        value={key}
                                    >
                                        {label}
                                    </option>

                                )
                            )}

                        </select>

                        <button
                            className="secondary-button"
                            onClick={loadRecords}
                        >
                            Оновити
                        </button>

                    </div>

                    <div className="maintenance-grid">

                        {filteredRecords.map(record => (

                            <article
                                className="maintenance-card"
                                key={record.Id}
                            >

                                <div className="request-heading">

                                    <h2>{record.AircraftType}</h2>

                                    <span className={
                                        'request-status ' +
                                        record.Status
                                    }>
                                        {statuses[record.Status]}
                                    </span>

                                </div>

                                <p className="maintenance-registration">
                                    {record.RegistrationNumber}
                                </p>

                                <div className="request-details">

                                    <div>

                                        <span>Початок (UTC)</span>

                                        <strong>
                                            {record.StartAt}
                                        </strong>

                                    </div>

                                    <div>

                                        <span>Завершення (UTC)</span>

                                        <strong>
                                            {record.EndAt}
                                        </strong>

                                    </div>

                                </div>

                                <div className="maintenance-description">

                                    <span className="muted">
                                        Опис робіт
                                    </span>

                                    <p>
                                        {record.Description ||
                                            'Опис відсутній'}
                                    </p>

                                </div>

                                {canEdit && (

                                    <div className="request-actions">

                                        {record.Status === 'PLANNED' && (

                                            <>

                                                <button
                                                    onClick={() =>
                                                        changeStatus(
                                                            record.Id,
                                                            'IN_PROGRESS'
                                                        )
                                                    }
                                                >
                                                    Почати обслуговування
                                                </button>

                                                <button
                                                    className="edit-button"
                                                    onClick={() =>
                                                        openEdit(record)
                                                    }
                                                >
                                                    Редагувати
                                                </button>

                                                <button
                                                    className="secondary-button"
                                                    onClick={() =>
                                                        changeStatus(
                                                            record.Id,
                                                            'CANCELLED'
                                                        )
                                                    }
                                                >
                                                    Скасувати
                                                </button>

                                            </>

                                        )}

                                        {record.Status ===
                                            'IN_PROGRESS' && (

                                            <button
                                                onClick={() =>
                                                    changeStatus(
                                                        record.Id,
                                                        'COMPLETED'
                                                    )
                                                }
                                            >
                                                Завершити обслуговування
                                            </button>

                                        )}

                                    </div>

                                )}

                            </article>

                        ))}

                    </div>

                    {filteredRecords.length === 0 && (
                        <p className="empty">
                            Записи обслуговування відсутні
                        </p>
                    )}

                </>

            ) : (

                <div className="panel">

                    <h3>Внесення даних</h3>

                    <p>
                        Ви можете планувати обслуговування.
                        Перегляд існуючих записів недоступний.
                    </p>

                </div>

            )}

        </div>
    );
}