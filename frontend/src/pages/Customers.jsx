import CrudPage from '../components/CrudPage';

export default function Customers({ user }) {
    const fields = [
        {
            name: 'Name',
            label: 'Назва замовника',
            maxLength: 200
        },
        {
            name: 'Address',
            label: 'Адреса',
            maxLength: 300
        },
        {
            name: 'Phone',
            label: 'Телефон',
            maxLength: 32
        },
        {
            name: 'Email',
            label: 'Електронна пошта',
            type: 'email',
            maxLength: 254
        }
    ];

    return (
        <CrudPage
            title="Замовники"
            endpoint="/customers"
            fields={fields}
            user={user}
        />
    );
}