import { useEffect, useState } from 'react';
import { api } from '../api';
import CrudPage from '../components/CrudPage';

export default function CrewMembers({ user }) {

    const [crews, setCrews] = useState([]);
    const [error, setError] = useState('');

    const canRead = user.role !== 'writer';

    useEffect(() => {

        if (!canRead) return;

        api('/crews')
            .then(setCrews)
            .catch(error => {
                setError(error.message);
            });

    }, [canRead]);

    const fields = [
        {
            name: 'FullName',
            label: 'ПІБ співробітника',
            maxLength: 150
        },
        {
            name: 'Position',
            label: 'Посада',

            options: [
                {
                    value: 'Командир повітряного судна',
                    label: 'Командир повітряного судна'
                },
                {
                    value: 'Другий пілот',
                    label: 'Другий пілот'
                },
                {
                    value: 'Бортінженер',
                    label: 'Бортінженер'
                },
                {
                    value: 'Штурман',
                    label: 'Штурман'
                },
                {
                    value: 'Оператор вантажу',
                    label: 'Оператор вантажу'
                },
                {
                    value: 'Бортовий технік',
                    label: 'Бортовий технік'
                }
            ]
        },
        {
            name: 'Qualification',
            label: 'Кваліфікація',
            maxLength: 200
        },
        {
            name: 'Phone',
            label: 'Телефон',
            type: 'tel',
            maxLength: 32
        },
        {
            name: 'CrewId',
            label: 'Екіпаж',
            type: 'number',
            min: 1,
            optional: true,

            options: canRead
                ? crews.map(crew => ({
                    value: crew.Id,

                    label: crew.Name +
                        (
                            crew.ActiveFlight
                                ? ' (виконує рейс)'
                                : ''
                        ),

                    disabled: Boolean(crew.ActiveFlight)
                }))
                : undefined
        }
    ];

    return (
        <div>

            {error && (
                <p className="error">{error}</p>
            )}

            <CrudPage
                title="Члени екіпажів"
                endpoint="/crew-members"
                fields={fields}
                user={user}
            />

        </div>
    );
}