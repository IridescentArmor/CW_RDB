import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const requestStatuses = {
    NEW: 'Нова',
    CONFIRMED: 'Підтверджено',
    IN_PROGRESS: 'Виконується',
    COMPLETED: 'Виконано',
    CANCELLED: 'Скасовано'
};

const cargoStatuses = {
    WAITING_LOADING: 'Очікує завантаження',
    IN_FLIGHT: 'У польоті',
    WAITING_UNLOADING: 'Очікує розвантаження',
    WAITING_CUSTOMER: 'Очікує замовника',
    DELIVERED: 'Доставлено'
};

function emptyCargo() {

    return {
        Name: '',
        WeightTonnes: '',
        VolumeM3: '',
        DepartureAirportId: '',
        ArrivalAirportId: '',
        DeliveryDeadline: '',
        CategoryIds: []
    };
}

export default function TransportRequests({ user }) {

    const [records, setRecords] = useState([]);

    const [customers, setCustomers] = useState([]);
    const [airports, setAirports] = useState([]);
    const [categories, setCategories] = useState([]);

    const [customerId, setCustomerId] = useState('');
    const [notes, setNotes] = useState('');
    const [items, setItems] = useState([emptyCargo()]);

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('ALL');

    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const canRead = user.role !== 'writer';
    const canAdd = user.role !== 'reader';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';


    const loadRecords = useCallback(async () => {

        if (!canRead) return;

        try {

            const result = await api('/transport-requests');

            setRecords(result);

        } catch (error) {
            setError(error.message);
        }

    }, [canRead]);


    const loadOptions = useCallback(async () => {

        if (!canAdd) return;

        try {

            const result = await api(
                '/transport-requests/form-options'
            );

            setCustomers(result.customers);
            setAirports(result.airports);
            setCategories(result.categories);

        } catch (error) {
            setError(error.message);
        }

    }, [canAdd]);

    useEffect(() => {

        loadRecords();
        loadOptions();

    }, [loadRecords, loadOptions]);


    function airportLabel(airport) {

        return (
            (airport.IataCode || airport.IcaoCode) +
            ' — ' +
            airport.City +
            ' — ' +
            airport.Name
        );
    }


    function categoryLabel(category) {

        const parent = categories.find(c =>
            Number(c.Id) === Number(category.ParentCategoryId)
        );

        return parent
            ? parent.Name + ' / ' + category.Name
            : category.Name;
    }


    function openAdd() {

        setEditingId(null);
        setCustomerId('');
        setNotes('');
        setItems([emptyCargo()]);

        setError('');
        setMessage('');
        setShowForm(true);

        loadOptions();
    }


    function openEdit(record) {

        setEditingId(record.Id);
        setCustomerId(String(record.CustomerId));
        setNotes(record.Notes || '');

        setError('');
        setMessage('');
        setShowForm(true);

        loadOptions();

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    }


    function changeCargo(index, field, value) {

        setItems(old => old.map((item, i) =>

            i === index
                ? { ...item, [field]: value }
                : item

        ));
    }


    function toggleCategory(index, categoryId) {

        const ids = items[index].CategoryIds;

        const id = Number(categoryId);

        const nextIds = ids.includes(id)

            ? ids.filter(value => value !== id)

            : [...ids, id];

        changeCargo(index, 'CategoryIds', nextIds);
    }


    function addCargo() {

        if (items.length >= 50) return;

        setItems(old => [
            ...old,
            emptyCargo()
        ]);
    }


    function removeCargo(index) {

        if (items.length <= 1) return;

        setItems(old =>
            old.filter((item, i) => i !== index)
        );
    }


    const totalWeight = items.reduce(
        (sum, item) =>
            sum + (Number(item.WeightTonnes) || 0),
        0
    );

    const totalVolume = items.reduce(
        (sum, item) =>
            sum + (Number(item.VolumeM3) || 0),
        0
    );


    async function saveRequest(event) {

        event.preventDefault();

        if (saving) return;

        setError('');
        setMessage('');

        if (!customerId) {

            setError('Оберіть замовника');
            return;
        }

        if (editingId === null) {

            for (let i = 0; i < items.length; i++) {

                const item = items[i];

                if (!item.CategoryIds.length) {

                    setError(
                        'Оберіть категорії для вантажу №' + (i + 1)
                    );

                    return;
                }

                if (
                    item.DepartureAirportId ===
                    item.ArrivalAirportId
                ) {

                    setError(
                        'Аеропорти вантажу №' +
                        (i + 1) +
                        ' повинні відрізнятися'
                    );

                    return;
                }
            }
        }

        setSaving(true);

        try {

            if (editingId === null) {

                const result = await api(
                    '/transport-requests',
                    'POST',
                    {
                        CustomerId: customerId,
                        Notes: notes,
                        Cargo: items
                    }
                );

                setMessage(
                    'Створено заявку ' + result.RequestNumber
                );

            } else {

                await api(
                    '/transport-requests/' + editingId,
                    'PUT',
                    {
                        CustomerId: customerId,
                        Notes: notes
                    }
                );

                setMessage('Заявку успішно оновлено');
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


    async function changeStatus(id, status) {

        if (
            status === 'CANCELLED' &&
            !confirm('Скасувати заявку?')
        ) {
            return;
        }

        setError('');
        setMessage('');

        try {

            await api(
                '/transport-requests/' + id + '/status',
                'PATCH',
                { Status: status }
            );

            setMessage('Статус заявки оновлено');

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }


    async function deleteRequest(id) {

        if (!confirm(
            'Видалити заявку разом з усіма її вантажами?'
        )) {
            return;
        }

        setError('');
        setMessage('');

        try {

            await api(
                '/transport-requests/' + id,
                'DELETE'
            );

            setMessage('Заявку видалено');

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }


    const filteredRecords = records.filter(record => {

        if (
            filter !== 'ALL' &&
            record.Status !== filter
        ) {
            return false;
        }

        const value = search.trim().toLowerCase();

        return [

            record.RequestNumber,
            record.CustomerName,
            record.Notes,

            ...(record.Cargo || []).map(c => c.Name)

        ].some(text =>

            String(text || '')
                .toLowerCase()
                .includes(value)

        );
    });

    return (

        <div>

            <div className="page-heading">

                <div>

                    <h1>Заявки на перевезення</h1>

                    <p className="muted">
                        Оформлення та виконання замовлень
                    </p>

                </div>

                {canAdd && (

                    <button onClick={openAdd}>
                        + Нова заявка
                    </button>

                )}

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            {message && (
                <p className="success-message">{message}</p>
            )}

            {/* Форма оформления заказа */}

            {showForm && (

                <section className="panel order-form">

                    <h2>

                        {editingId === null
                            ? 'Нова заявка на перевезення'
                            : 'Редагування заявки'}

                    </h2>

                    {editingId === null && (

                        <p className="muted">
                            Номер заявки буде сформовано автоматично.
                        </p>

                    )}

                    <form onSubmit={saveRequest}>

                        <div className="order-section-heading">

                            <h3>1. Замовник</h3>

                            <Link
                                className="request-link"
                                to="/customers"
                            >
                                + Новий замовник
                            </Link>

                        </div>

                        <label>

                            Назва замовника

                            <select
                                value={customerId}
                                onChange={e =>
                                    setCustomerId(e.target.value)
                                }
                                disabled={saving}
                                required
                            >

                                <option value="">
                                    Оберіть замовника
                                </option>

                                {customers.map(c => (

                                    <option key={c.Id} value={c.Id}>
                                        {c.Name}
                                    </option>

                                ))}

                            </select>

                        </label>

                        {/* Грузы новой заявки */}

                        {editingId === null && (

                            <>

                                <h3 className="order-section-heading">
                                    2. Вантажі
                                </h3>

                                {items.map((item, index) => (

                                    <div
                                        className="order-cargo-card"
                                        key={index}
                                    >

                                        <div className="order-cargo-heading">

                                            <h3>
                                                Вантаж №{index + 1}
                                            </h3>

                                            {items.length > 1 && (

                                                <button
                                                    type="button"
                                                    className="delete-button"
                                                    onClick={() =>
                                                        removeCargo(index)
                                                    }
                                                    disabled={saving}
                                                >
                                                    Видалити
                                                </button>

                                            )}

                                        </div>

                                        <label>

                                            Назва вантажу

                                            <input
                                                value={item.Name}
                                                onChange={e =>
                                                    changeCargo(
                                                        index,
                                                        'Name',
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Наприклад, електронне обладнання"
                                                maxLength={200}
                                                disabled={saving}
                                                required
                                            />

                                        </label>

                                        <div className="order-fields">

                                            <label>

                                                Аеропорт відправлення

                                                <select
                                                    value={item.DepartureAirportId}
                                                    onChange={e =>
                                                        changeCargo(
                                                            index,
                                                            'DepartureAirportId',
                                                            e.target.value
                                                        )
                                                    }
                                                    disabled={saving}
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
                                                            {airportLabel(a)}
                                                        </option>

                                                    ))}

                                                </select>

                                            </label>

                                            <label>

                                                Аеропорт призначення

                                                <select
                                                    value={item.ArrivalAirportId}
                                                    onChange={e =>
                                                        changeCargo(
                                                            index,
                                                            'ArrivalAirportId',
                                                            e.target.value
                                                        )
                                                    }
                                                    disabled={saving}
                                                    required
                                                >

                                                    <option value="">
                                                        Оберіть аеропорт
                                                    </option>

                                                    {airports.map(a => (

                                                        <option
                                                            key={a.Id}
                                                            value={a.Id}
                                                            disabled={
                                                                String(a.Id) ===
                                                                item.DepartureAirportId
                                                            }
                                                        >
                                                            {airportLabel(a)}
                                                        </option>

                                                    ))}

                                                </select>

                                            </label>

                                            <label>

                                                Маса, т

                                                <input
                                                    type="number"
                                                    min="0.001"
                                                    max="99999.999"
                                                    step="0.001"
                                                    value={item.WeightTonnes}
                                                    onChange={e =>
                                                        changeCargo(
                                                            index,
                                                            'WeightTonnes',
                                                            e.target.value
                                                        )
                                                    }
                                                    disabled={saving}
                                                    required
                                                />

                                            </label>

                                            <label>

                                                Об'єм, м³

                                                <input
                                                    type="number"
                                                    min="0.001"
                                                    max="9999999.999"
                                                    step="0.001"
                                                    value={item.VolumeM3}
                                                    onChange={e =>
                                                        changeCargo(
                                                            index,
                                                            'VolumeM3',
                                                            e.target.value
                                                        )
                                                    }
                                                    disabled={saving}
                                                    required
                                                />

                                            </label>

                                            <label>

                                                Термін доставки (UTC)

                                                <input
                                                    type="datetime-local"
                                                    value={item.DeliveryDeadline}
                                                    onChange={e =>
                                                        changeCargo(
                                                            index,
                                                            'DeliveryDeadline',
                                                            e.target.value
                                                        )
                                                    }
                                                    disabled={saving}
                                                    required
                                                />

                                            </label>

                                        </div>

                                        <h4>Категорії вантажу</h4>

                                        <p className="muted">
                                            Можна обрати декілька категорій.
                                        </p>

                                        <div className="order-categories">

                                            {categories.map(c => (

                                                <label
                                                    className={
                                                        'order-category ' +

                                                        (
                                                            item.CategoryIds.includes(
                                                                Number(c.Id)
                                                            )
                                                                ? 'selected'
                                                                : ''
                                                        )
                                                    }
                                                    key={c.Id}
                                                >

                                                    <input
                                                        type="checkbox"
                                                        checked={
                                                            item.CategoryIds.includes(
                                                                Number(c.Id)
                                                            )
                                                        }
                                                        onChange={() =>
                                                            toggleCategory(
                                                                index,
                                                                c.Id
                                                            )
                                                        }
                                                        disabled={saving}
                                                    />

                                                    {categoryLabel(c)}

                                                </label>

                                            ))}

                                            {!categories.length && (

                                                <p className="muted">
                                                    Категорії відсутні.
                                                    Додайте їх у довіднику.
                                                </p>

                                            )}

                                        </div>

                                    </div>

                                ))}

                                <button
                                    type="button"
                                    className="order-add-cargo"
                                    onClick={addCargo}
                                    disabled={
                                        saving ||
                                        items.length >= 50
                                    }
                                >
                                    + Додати ще один вантаж
                                </button>

                            </>

                        )}

                        <h3 className="order-section-heading">
                            {editingId === null ? '3. ' : ''}
                            Додаткова інформація
                        </h3>

                        <label>

                            Примітки та побажання замовника

                            <textarea
                                value={notes}
                                onChange={e =>
                                    setNotes(e.target.value)
                                }
                                maxLength={1000}
                                rows={4}
                                placeholder="Особливі умови транспортування..."
                                disabled={saving}
                            />

                        </label>

                        {/* Итоги заказа */}

                        {editingId === null && (

                            <div className="order-summary">

                                <div>

                                    <span>Вантажів</span>
                                    <strong>{items.length}</strong>

                                </div>

                                <div>

                                    <span>Загальна маса</span>

                                    <strong>
                                        {totalWeight.toFixed(3)} т
                                    </strong>

                                </div>

                                <div>

                                    <span>Загальний об'єм</span>

                                    <strong>
                                        {totalVolume.toFixed(3)} м³
                                    </strong>

                                </div>

                            </div>

                        )}

                        <div className="form-actions">

                            <button
                                type="submit"
                                disabled={saving}
                            >

                                {saving
                                    ? 'Збереження...'
                                    : editingId === null
                                        ? 'Створити заявку'
                                        : 'Зберегти зміни'}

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

                </section>

            )}

            {/* Существующие заявки */}

            {canRead && (

                <>

                    <div className="request-stats">

                        {[
                            ['Усього заявок', records.length],

                            ['Нові', records.filter(r =>
                                r.Status === 'NEW'
                            ).length],

                            ['Виконуються', records.filter(r =>
                                r.Status === 'IN_PROGRESS'
                            ).length],

                            ['Виконано', records.filter(r =>
                                r.Status === 'COMPLETED'
                            ).length]

                        ].map(([label, count]) => (

                            <div
                                className="request-stat"
                                key={label}
                            >
                                <span>{label}</span>
                                <strong>{count}</strong>
                            </div>

                        ))}

                    </div>

                    <div className="table-toolbar">

                        <input
                            value={search}
                            onChange={e =>
                                setSearch(e.target.value)
                            }
                            placeholder="Номер заявки, замовник, вантаж..."
                        />

                        <select
                            value={filter}
                            onChange={e =>
                                setFilter(e.target.value)
                            }
                        >

                            <option value="ALL">
                                Усі заявки
                            </option>

                            {Object.entries(requestStatuses).map(
                                ([value, label]) => (

                                    <option
                                        key={value}
                                        value={value}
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

                    <div className="request-grid">

                        {filteredRecords.map(record => (

                            <article
                                className="request-card"
                                key={record.Id}
                            >

                                <div className="request-heading">

                                    <h2>{record.RequestNumber}</h2>

                                    <span className={
                                        'request-status ' + record.Status
                                    }>

                                        {requestStatuses[record.Status]}

                                    </span>

                                </div>

                                <h3>{record.CustomerName}</h3>

                                <p className="muted">
                                    Створено: {record.CreatedAt} UTC
                                </p>

                                <div className="request-details">

                                    <div>

                                        <span>Вантажів</span>

                                        <strong>
                                            {record.CargoCount}
                                        </strong>

                                    </div>

                                    <div>

                                        <span>Доставлено</span>

                                        <strong>
                                            {record.DeliveredCount}
                                        </strong>

                                    </div>

                                    <div>

                                        <span>Маса</span>

                                        <strong>
                                            {record.TotalWeight} т
                                        </strong>

                                    </div>

                                    <div>

                                        <span>Об'єм</span>

                                        <strong>
                                            {record.TotalVolume} м³
                                        </strong>

                                    </div>

                                </div>

                                {/* Детали каждого груза */}

                                {(record.Cargo || []).map(c => (

                                    <div
                                        className="order-cargo-preview"
                                        key={c.Id}
                                    >

                                        <div className="order-cargo-heading">

                                            <strong>{c.Name}</strong>

                                            <span className="request-status">
                                                {cargoStatuses[c.Status]}
                                            </span>

                                        </div>

                                        <h3>
                                            {c.Departure}
                                            {' → '}
                                            {c.Arrival}
                                        </h3>

                                        <p className="muted">
                                            {c.WeightTonnes} т
                                            {' · '}
                                            {c.VolumeM3} м³
                                        </p>

                                        <p>
                                            Доставка до: {c.DeliveryDeadline} UTC
                                        </p>

                                        <div className="order-category-tags">

                                            {(c.Categories || []).map(
                                                (category, index) => (

                                                    <span key={index}>
                                                        {category}
                                                    </span>

                                                )
                                            )}

                                        </div>

                                    </div>

                                ))}

                                {record.Notes && (

                                    <div className="order-notes">

                                        <strong>Примітки</strong>

                                        <p>{record.Notes}</p>

                                    </div>

                                )}

                                <div className="form-actions">

                                    <Link
                                        className="request-link"
                                        to={'/cargo?requestId=' + record.Id}
                                    >
                                        Управління вантажами
                                    </Link>

                                    {canEdit && record.Status === 'NEW' && (

                                        <>

                                            <button onClick={() =>
                                                changeStatus(
                                                    record.Id,
                                                    'CONFIRMED'
                                                )
                                            }>
                                                Підтвердити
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
                                                className="delete-button"
                                                onClick={() =>
                                                    deleteRequest(record.Id)
                                                }
                                            >
                                                Видалити
                                            </button>

                                        </>

                                    )}

                                    {canEdit &&

                                        ['NEW', 'CONFIRMED']
                                            .includes(record.Status) && (

                                            <button
                                                className="secondary-button"
                                                onClick={() =>
                                                    changeStatus(
                                                        record.Id,
                                                        'CANCELLED'
                                                    )
                                                }
                                            >
                                                Скасувати заявку
                                            </button>

                                        )}

                                </div>

                            </article>

                        ))}

                    </div>

                    {!filteredRecords.length && (

                        <p className="empty">
                            Заявки відсутні
                        </p>

                    )}

                </>

            )}

            {!canRead && (

                <div className="panel">

                    Ви можете створювати нові заявки
                    разом з вантажами.
                    Перегляд існуючих заявок недоступний.

                </div>

            )}

        </div>

    );
}