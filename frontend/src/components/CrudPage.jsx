import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

export default function CrudPage({
    title,
    endpoint,
    fields,
    user,
    onRecordsLoaded
}) {
    const [records, setRecords] = useState([]);
    const [form, setForm] = useState({});
    const [editingId, setEditingId] = useState(null);
    const [showForm, setShowForm] = useState(false);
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
            const result = await api(endpoint);

            setRecords(result);

            if (onRecordsLoaded) {
                onRecordsLoaded(result);
            }

        } catch (error) {
            setError(error.message);
        }

    }, [endpoint, canRead, onRecordsLoaded]);

    useEffect(() => {
        loadRecords();
    }, [loadRecords]);


    function openAddForm() {
        const emptyForm = {};

        for (const field of fields) {
            emptyForm[field.name] = '';
        }

        setForm(emptyForm);
        setEditingId(null);
        setShowForm(true);
        setError('');
        setMessage('');
    }


    function openEditForm(record) {
        const values = {};

        for (const field of fields) {
            values[field.name] = String(
                record[field.name] ?? ''
            );
        }

        setForm(values);
        setEditingId(record.Id);
        setShowForm(true);
        setError('');
        setMessage('');
    }


    function changeField(event) {
        const { name, value } = event.target;

        setForm(old => ({
            ...old,
            [name]: value
        }));
    }


    async function saveRecord(event) {
        event.preventDefault();

        setError('');
        setMessage('');

        try {
            if (editingId !== null) {

                await api(
                    endpoint + '/' + editingId,
                    'PUT',
                    form
                );

                setMessage('Запис успішно оновлено');

            } else {

                await api(
                    endpoint,
                    'POST',
                    form
                );

                setMessage('Запис успішно додано');
            }

            setShowForm(false);
            setEditingId(null);

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }


    async function deleteRecord(id) {
        if (!confirm('Видалити цей запис?')) {
            return;
        }

        setError('');
        setMessage('');

        try {
            await api(
                endpoint + '/' + id,
                'DELETE'
            );

            setMessage('Запис успішно видалено');

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }


    function getOptions(field) {

        if (field.optionGroups) {

            const options = [];

            for (const group of field.optionGroups) {
                for (const option of group.options) {
                    options.push(option);
                }
            }

            return options;
        }

        return field.options || [];
    }


    function getFieldValue(record, field) {
        const options = getOptions(field);

        const option = options.find(option =>
            String(option.value) ===
            String(record[field.name])
        );

        if (option) {
            return option.label;
        }

        return record[field.name] ?? '';
    }


    function isOptionDisabled(field, option) {

        if (option.disabled) {
            return true;
        }


        if (
            field.name === 'ParentTypeId' &&
            editingId !== null &&
            String(option.value) === String(editingId)
        ) {
            return true;
        }


        if (
            field.name === 'ParentCategoryId' &&
            editingId !== null &&
            String(option.value) === String(editingId)
        ) {
            return true;
        }

        return false;
    }

    const filteredRecords = records.filter(record =>
        String(record.Id).includes(search) ||

        fields.some(field =>
            String(getFieldValue(record, field))
                .toLowerCase()
                .includes(search.toLowerCase())
        )
    );

    return (
        <div>

            <div className="page-heading">

                <div>
                    <h1>{title}</h1>

                    <p className="muted">
                        Управління записами бази даних
                    </p>
                </div>

                {canAdd && (
                    <button onClick={openAddForm}>
                        + Додати запис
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

            {/* Форма добавления и редактирования */}

            {showForm && (

                <div className="panel crud-form">

                    <h2>
                        {editingId !== null
                            ? 'Редагування запису'
                            : 'Додавання запису'}
                    </h2>

                    <form onSubmit={saveRecord}>

                        <div className="form-grid">

                            {fields.map(field => (

                                <div key={field.name}>

                                    <label>
                                        {field.label}
                                    </label>

                                    {(
                                        field.options ||
                                        field.optionGroups
                                    ) ? (

                                        <select
                                            name={field.name}
                                            value={
                                                form[field.name] ?? ''
                                            }
                                            onChange={changeField}
                                            required={!field.optional}
                                        >

                                            <option value="">
                                                {field.optional
                                                    ? 'Не вибрано'
                                                    : 'Оберіть значення'}
                                            </option>

                                            {/* Группированный список */}

                                            {field.optionGroups ? (

                                                field.optionGroups.map(
                                                    group => (

                                                        <optgroup
                                                            key={group.label}
                                                            label={group.label}
                                                        >

                                                            {group.options.map(
                                                                option => (

                                                                    <option
                                                                        key={option.value}
                                                                        value={option.value}
                                                                        disabled={
                                                                            isOptionDisabled(
                                                                                field,
                                                                                option
                                                                            )
                                                                        }
                                                                    >
                                                                        {option.label}
                                                                    </option>

                                                                )
                                                            )}

                                                        </optgroup>

                                                    )
                                                )

                                            ) : (

                                                /* Обычный список */

                                                field.options.map(
                                                    option => (

                                                        <option
                                                            key={option.value}
                                                            value={option.value}
                                                            disabled={
                                                                isOptionDisabled(
                                                                    field,
                                                                    option
                                                                )
                                                            }
                                                        >
                                                            {option.label}
                                                        </option>

                                                    )
                                                )

                                            )}

                                        </select>

                                    ) : field.type === 'textarea' ? (

                                        <textarea
                                            name={field.name}
                                            value={
                                                form[field.name] ?? ''
                                            }
                                            onChange={changeField}
                                            maxLength={field.maxLength}
                                            required={!field.optional}
                                            rows={4}
                                        />

                                    ) : (

                                        <input
                                            name={field.name}
                                            type={field.type || 'text'}
                                            value={
                                                form[field.name] ?? ''
                                            }
                                            onChange={changeField}
                                            maxLength={field.maxLength}
                                            min={field.min}
                                            max={field.max}
                                            step={field.step}
                                            required={!field.optional}
                                        />

                                    )}

                                </div>

                            ))}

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

            {/* Таблица записей */}

            {canRead ? (

                <div className="panel">

                    <div className="table-toolbar">

                        <p>
                            Записів: {filteredRecords.length}
                        </p>

                        <input
                            placeholder="Пошук..."
                            value={search}
                            onChange={e =>
                                setSearch(e.target.value)
                            }
                        />

                    </div>

                    <div className="table-wrapper">

                        <table>

                            <thead>

                                <tr>

                                    <th>ID</th>

                                    {fields.map(field => (

                                        <th key={field.name}>
                                            {field.label}
                                        </th>

                                    ))}

                                    {canEdit && <th>Дії</th>}

                                </tr>

                            </thead>

                            <tbody>

                                {filteredRecords.map(record => (

                                    <tr key={record.Id}>

                                        <td>{record.Id}</td>

                                        {fields.map(field => (

                                            <td key={field.name}>

                                                {getFieldValue(
                                                    record,
                                                    field
                                                )}

                                            </td>

                                        ))}

                                        {canEdit && (

                                            <td>

                                                <div className="table-actions">

                                                    <button
                                                        className="edit-button"
                                                        onClick={() =>
                                                            openEditForm(record)
                                                        }
                                                    >
                                                        Редагувати
                                                    </button>

                                                    <button
                                                        className="delete-button"
                                                        onClick={() =>
                                                            deleteRecord(record.Id)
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
                                Записи відсутні
                            </p>

                        )}

                    </div>

                </div>

            ) : (

                <div className="panel">

                    <h3>Внесення даних</h3>

                    <p>
                        Ви можете додавати нові записи.
                        Перегляд існуючих записів недоступний.
                    </p>

                </div>

            )}

        </div>
    );
}