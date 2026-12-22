import { useState } from 'react';
import CrudPage from '../components/CrudPage';

export default function AircraftTypes({ user }) {

    const [types, setTypes] = useState([]);

    const canRead = user.role !== 'writer';


    const categories = types.filter(
        type => type.ParentTypeId == null
    );


    const fields = [
        {
            name: 'Name',
            label: 'Назва типу або моделі',
            maxLength: 100
        },
        {
            name: 'Description',
            label: 'Опис',
            maxLength: 500,
            optional: true
        },
        {
            name: 'ParentTypeId',
            label: 'Батьківська категорія',
            type: 'number',
            min: 1,
            optional: true,

            options: canRead
                ? categories.map(category => ({
                    value: category.Id,
                    label: category.Name
                }))
                : undefined
        }
    ];

    return (
        <div>

            {canRead && (
                <div className="aircraft-hierarchy">

                    <h2>Класифікація літальних апаратів</h2>

                    <div className="aircraft-category-grid">

                        {categories.map(category => {

                            const models = types.filter(
                                type =>
                                    Number(type.ParentTypeId) ===
                                    Number(category.Id)
                            );

                            return (
                                <div
                                    className="aircraft-category-card"
                                    key={category.Id}
                                >

                                    <h3>{category.Name}</h3>

                                    <p className="muted">
                                        {category.Description}
                                    </p>

                                    <p className="muted">
                                        Моделей: {models.length}
                                    </p>

                                    <div className="aircraft-model-list">

                                        {models.map(model => (
                                            <div
                                                className="aircraft-model-item"
                                                key={model.Id}
                                            >

                                                <strong>
                                                    ✈ {model.Name}
                                                </strong>

                                                <small>
                                                    {model.Description}
                                                </small>

                                            </div>
                                        ))}

                                        {models.length === 0 && (
                                            <p className="muted">
                                                Моделі відсутні
                                            </p>
                                        )}

                                    </div>

                                </div>
                            );
                        })}

                    </div>

                </div>
            )}

            <CrudPage
                title="Типи літальних апаратів"
                endpoint="/aircraft-types"
                fields={fields}
                user={user}
                onRecordsLoaded={setTypes}
            />

        </div>
    );
}