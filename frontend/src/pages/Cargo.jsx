import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';

const statuses = {
    WAITING_LOADING: 'Очікує завантаження',
    IN_FLIGHT: 'У польоті',
    WAITING_UNLOADING: 'Очікує розвантаження',
    WAITING_CUSTOMER: 'Очікує замовника',
    DELIVERED: 'Доставлено'
};

const initialForm = {
    RequestId: '',
    Name: '',
    WeightTonnes: '',
    VolumeM3: '',
    DeliveryDeadline: '',
    DepartureAirportId: '',
    ArrivalAirportId: '',
    CategoryIds: []
};

export default function Cargo({ user }) {

    const [searchParams] = useSearchParams();

    const [records, setRecords] = useState([]);
    const [requests, setRequests] = useState([]);
    const [airports, setAirports] = useState([]);
    const [categories, setCategories] = useState([]);

    const [requestFilter, setRequestFilter] = useState(
        searchParams.get('requestId') || ''
    );

    const [statusFilter, setStatusFilter] = useState('');
    const [search, setSearch] = useState('');

    const [form, setForm] = useState(initialForm);
    const [categoryText, setCategoryText] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState('');

    const canRead = user.role !== 'writer';
    const canAdd = user.role !== 'reader';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';

    const loadRecords = useCallback(async () => {

        if (!canRead) return;

        try {
            const [goods, orders, ports, groups] =
                await Promise.all([
                    api('/cargo'),
                    api('/transport-requests'),
                    api('/airports'),
                    api('/cargo-categories')
                ]);

            setRecords(goods);
            setRequests(orders);
            setAirports(ports);
            setCategories(groups);

        } catch (error) {
            setError(error.message);
        }

    }, [canRead]);

    useEffect(() => {
        loadRecords();
    }, [loadRecords]);

    function openAdd() {
        setForm({
            ...initialForm,
            RequestId: requestFilter
        });

        setCategoryText('');
        setEditingId(null);
        setError('');
        setShowForm(true);
    }

    function openEdit(record) {

        setForm({
            RequestId: String(record.RequestId),
            Name: record.Name,
            WeightTonnes: String(record.WeightTonnes),
            VolumeM3: String(record.VolumeM3),

            DeliveryDeadline: record.DeliveryDeadline
                .replace(' ', 'T')
                .slice(0, 16),

            DepartureAirportId: String(
                record.DepartureAirportId
            ),

            ArrivalAirportId: String(
                record.ArrivalAirportId
            ),

            CategoryIds: String(record.CategoryIds || '')
                .split(',')
                .filter(Boolean)
        });

        setEditingId(record.Id);
        setError('');
        setShowForm(true);
    }

    function change(event) {
        const { name, value } = event.target;

        setForm(old => ({
            ...old,
            [name]: value
        }));
    }

    function toggleCategory(id) {

        const value = String(id);

        setForm(old => ({
            ...old,

            CategoryIds: old.CategoryIds.includes(value)
                ? old.CategoryIds.filter(x => x !== value)
                : [...old.CategoryIds, value]
        }));
    }

    async function save(event) {
        event.preventDefault();
        setError('');

        const data = {
            ...form,

            CategoryIds: canRead
                ? form.CategoryIds
                : categoryText.split(',')
                    .map(x => x.trim())
                    .filter(Boolean)
        };

        try {
            if (editingId !== null) {
                await api(
                    '/cargo/' + editingId,
                    'PUT',
                    data
                );
            } else {
                await api('/cargo', 'POST', data);
            }

            setShowForm(false);
            setEditingId(null);

            await loadRecords();

            if (!canRead) {
                alert('Вантаж успішно створено');
            }

        } catch (error) {
            setError(error.message);
        }
    }

    async function deleteCargo(id) {

        if (!confirm('Видалити вантаж?')) {
            return;
        }

        setError('');

        try {
            await api('/cargo/' + id, 'DELETE');
            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }

    async function deliver(id) {

        if (!confirm('Підтвердити отримання вантажу?')) {
            return;
        }

        setError('');

        try {
            await api(
                '/cargo/' + id + '/deliver',
                'PATCH'
            );

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }

    function editable(record) {

        return canEdit &&
            !Number(record.Assigned) &&
            record.Status === 'WAITING_LOADING' &&
            ['NEW', 'CONFIRMED']
                .includes(record.RequestStatus);
    }

    const filteredRecords = records.filter(record =>

        (
            !requestFilter ||
            String(record.RequestId) === requestFilter
        ) &&

        (
            !statusFilter ||
            record.Status === statusFilter
        ) &&

        (
            record.Name.toLowerCase()
                .includes(search.toLowerCase()) ||

            record.RequestNumber.toLowerCase()
                .includes(search.toLowerCase()) ||

            String(record.Categories || '')
                .toLowerCase()
                .includes(search.toLowerCase())
        )
    );

    const parents = categories.filter(
        c => c.ParentCategoryId == null
    );

    const airportFields = [
        {
            name: 'DepartureAirportId',
            label: 'Аеропорт відправлення'
        },
        {
            name: 'ArrivalAirportId',
            label: 'Аеропорт прибуття'
        }
    ];

    return (
        <div>

            <div className="page-heading">

                <div>
                    <h1>Вантажі</h1>

                    <p className="muted">
                        Управління вантажними перевезеннями
                    </p>
                </div>

                {canAdd && (
                    <button onClick={openAdd}>
                        + Додати вантаж
                    </button>
                )}

            </div>

            {error && <p className="error">{error}</p>}

            {showForm && (

                <div className="panel crud-form">

                    <h2>
                        {editingId !== null
                            ? 'Редагування вантажу'
                            : 'Новий вантаж'}
                    </h2>

                    <form onSubmit={save}>

                        <div className="form-grid">

                            <label>
                                Заявка

                                {canRead ? (

                                    <select
                                        name="RequestId"
                                        value={form.RequestId}
                                        onChange={change}
                                        disabled={editingId !== null}
                                        required
                                    >

                                        <option value="">
                                            Оберіть заявку
                                        </option>

                                        {requests.filter(r =>
                                            ['NEW', 'CONFIRMED']
                                                .includes(r.Status)
                                        ).map(r => (

                                            <option
                                                key={r.Id}
                                                value={r.Id}
                                            >
                                                {r.RequestNumber}
                                                {' — '}
                                                {r.CustomerName}
                                            </option>

                                        ))}

                                    </select>

                                ) : (

                                    <input
                                        type="number"
                                        name="RequestId"
                                        value={form.RequestId}
                                        onChange={change}
                                        min={1}
                                        required
                                    />

                                )}
                            </label>

                            <label>
                                Назва вантажу

                                <input
                                    name="Name"
                                    value={form.Name}
                                    onChange={change}
                                    maxLength={200}
                                    required
                                />
                            </label>

                            <label>
                                Маса (т)

                                <input
                                    type="number"
                                    name="WeightTonnes"
                                    value={form.WeightTonnes}
                                    onChange={change}
                                    min={0.001}
                                    max={99999.999}
                                    step={0.001}
                                    required
                                />
                            </label>

                            <label>
                                Об’єм (м³)

                                <input
                                    type="number"
                                    name="VolumeM3"
                                    value={form.VolumeM3}
                                    onChange={change}
                                    min={0.001}
                                    max={9999999.999}
                                    step={0.001}
                                    required
                                />
                            </label>

                            {airportFields.map(field => (

                                <label key={field.name}>

                                    {field.label}

                                    {canRead ? (

                                        <select
                                            name={field.name}
                                            value={form[field.name]}
                                            onChange={change}
                                            required
                                        >

                                            <option value="">
                                                Оберіть аеропорт
                                            </option>

                                            {airports.map(a => (

                                                <option
                                                    key={a.Id}
                                                    value={a.Id}
                                                >
                                                    {a.IataCode ||
                                                        a.IcaoCode}

                                                    {' — '}

                                                    {a.City}
                                                </option>

                                            ))}

                                        </select>

                                    ) : (

                                        <input
                                            type="number"
                                            name={field.name}
                                            value={form[field.name]}
                                            onChange={change}
                                            min={1}
                                            required
                                        />

                                    )}

                                </label>

                            ))}

                            <label>
                                Термін доставки (UTC)

                                <input
                                    type="datetime-local"
                                    name="DeliveryDeadline"
                                    value={form.DeliveryDeadline}
                                    onChange={change}
                                    required
                                />
                            </label>

                        </div>

                        <h3>Категорії вантажу</h3>

                        {canRead ? (

                            <div className="cargo-category-grid">

                                {parents.map(parent => (

                                    <div
                                        className="cargo-category-group"
                                        key={parent.Id}
                                    >

                                        <label className="cargo-check">

                                            <input
                                                type="checkbox"
                                                checked={
                                                    form.CategoryIds
                                                        .includes(
                                                            String(parent.Id)
                                                        )
                                                }
                                                onChange={() =>
                                                    toggleCategory(parent.Id)
                                                }
                                            />

                                            <strong>
                                                {parent.Name}
                                            </strong>

                                        </label>

                                        {categories.filter(c =>
                                            Number(c.ParentCategoryId) ===
                                            Number(parent.Id)
                                        ).map(c => (

                                            <label
                                                className="cargo-check cargo-child"
                                                key={c.Id}
                                            >

                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        form.CategoryIds
                                                            .includes(
                                                                String(c.Id)
                                                            )
                                                    }
                                                    onChange={() =>
                                                        toggleCategory(c.Id)
                                                    }
                                                />

                                                {c.Name}

                                            </label>

                                        ))}

                                    </div>

                                ))}

                            </div>

                        ) : (

                            <label>
                                ID категорій через кому

                                <input
                                    value={categoryText}
                                    onChange={e =>
                                        setCategoryText(e.target.value)
                                    }
                                    placeholder="1, 3, 5"
                                    required
                                />
                            </label>

                        )}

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

                <div className="panel">

                    <div className="table-toolbar">

                        <input
                            placeholder="Пошук вантажів..."
                            value={search}
                            onChange={e =>
                                setSearch(e.target.value)
                            }
                        />

                        <select
                            value={requestFilter}
                            onChange={e =>
                                setRequestFilter(e.target.value)
                            }
                        >

                            <option value="">
                                Усі заявки
                            </option>

                            {requests.map(r => (

                                <option key={r.Id} value={r.Id}>
                                    {r.RequestNumber}
                                </option>

                            ))}

                        </select>

                        <select
                            value={statusFilter}
                            onChange={e =>
                                setStatusFilter(e.target.value)
                            }
                        >

                            <option value="">
                                Усі статуси
                            </option>

                            {Object.entries(statuses).map(
                                ([key, label]) => (

                                    <option key={key} value={key}>
                                        {label}
                                    </option>

                                )
                            )}

                        </select>

                    </div>

                    <div className="table-wrapper">

                        <table>

                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Вантаж</th>
                                    <th>Заявка</th>
                                    <th>Категорії</th>
                                    <th>Маршрут</th>
                                    <th>Маса</th>
                                    <th>Об’єм</th>
                                    <th>Термін доставки</th>
                                    <th>Статус</th>
                                    <th>Рейс</th>

                                    {canEdit && <th>Дії</th>}
                                </tr>
                            </thead>

                            <tbody>

                                {filteredRecords.map(c => (

                                    <tr key={c.Id}>

                                        <td>{c.Id}</td>

                                        <td>
                                            <strong>{c.Name}</strong>
                                        </td>

                                        <td>{c.RequestNumber}</td>

                                        <td>
                                            {c.Categories || '—'}
                                        </td>

                                        <td>
                                            {c.DepartureCode}
                                            {' → '}
                                            {c.ArrivalCode}
                                        </td>

                                        <td>{c.WeightTonnes} т</td>

                                        <td>{c.VolumeM3} м³</td>

                                        <td>
                                            {c.DeliveryDeadline}
                                        </td>

                                        <td>

                                            <span className={
                                                'request-status ' +
                                                c.Status
                                            }>
                                                {statuses[c.Status]}
                                            </span>

                                        </td>

                                        <td>
                                            {c.FlightNumbers || '—'}
                                        </td>

                                        {canEdit && (

                                            <td>

                                                <div className="table-actions">

                                                    {editable(c) && (

                                                        <>

                                                            <button
                                                                className="edit-button"
                                                                onClick={() =>
                                                                    openEdit(c)
                                                                }
                                                            >
                                                                Редагувати
                                                            </button>

                                                            <button
                                                                className="delete-button"
                                                                onClick={() =>
                                                                    deleteCargo(c.Id)
                                                                }
                                                            >
                                                                Видалити
                                                            </button>

                                                        </>

                                                    )}

                                                    {c.Status ===
                                                        'WAITING_CUSTOMER' && (

                                                        <button
                                                            onClick={() =>
                                                                deliver(c.Id)
                                                            }
                                                        >
                                                            Видати замовнику
                                                        </button>

                                                    )}

                                                </div>

                                            </td>

                                        )}

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                        {filteredRecords.length === 0 && (
                            <p className="empty">
                                Вантажі відсутні
                            </p>
                        )}

                    </div>

                </div>

            ) : (

                <div className="panel">

                    <h3>Внесення даних</h3>

                    <p>
                        Ви можете додавати вантажі.
                        Перегляд існуючих записів недоступний.
                    </p>

                </div>

            )}

        </div>
    );
}