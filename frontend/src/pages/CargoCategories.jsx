import { useState } from 'react';
import CrudPage from '../components/CrudPage';

export default function CargoCategories({ user }) {

    const [categories, setCategories] = useState([]);

    const canRead = user.role !== 'writer';

    const parents = categories.filter(
        c => c.ParentCategoryId == null
    );

    const fields = [
        {
            name: 'Name',
            label: 'Назва категорії',
            maxLength: 100
        },
        {
            name: 'Description',
            label: 'Опис',
            type: 'textarea',
            maxLength: 500,
            optional: true
        },
        {
            name: 'ParentCategoryId',
            label: 'Батьківська категорія',
            type: 'number',
            min: 1,
            optional: true,

            options: canRead
                ? parents.map(c => ({
                    value: c.Id,
                    label: c.Name
                }))
                : undefined
        }
    ];

    return (
        <div>

            {canRead && (
                <div className="aircraft-hierarchy">

                    <h2>Класифікація вантажів</h2>

                    <div className="aircraft-category-grid">

                        {parents.map(parent => {

                            const children = categories.filter(
                                c => Number(c.ParentCategoryId) ===
                                    Number(parent.Id)
                            );

                            return (
                                <div
                                    className="aircraft-category-card"
                                    key={parent.Id}
                                >

                                    <h3>{parent.Name}</h3>

                                    <p className="muted">
                                        {parent.Description}
                                    </p>

                                    <p className="muted">
                                        Підкатегорій: {children.length}
                                    </p>

                                    <div className="aircraft-model-list">

                                        {children.map(child => (
                                            <div
                                                className="aircraft-model-item"
                                                key={child.Id}
                                            >
                                                <strong>
                                                    {child.Name}
                                                </strong>

                                                <small>
                                                    {child.Description}
                                                </small>
                                            </div>
                                        ))}

                                        {children.length === 0 && (
                                            <p className="muted">
                                                Підкатегорії відсутні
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
                title="Категорії вантажів"
                endpoint="/cargo-categories"
                fields={fields}
                user={user}
                onRecordsLoaded={setCategories}
            />

        </div>
    );
}