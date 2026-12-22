import FlightForm from './FlightForm';

export default function FlightEditForm({
    flightId,
    onSaved,
    onCancel
}) {

    return (

        <FlightForm

            key={flightId}

            flightId={flightId}

            onSaved={onSaved}

            onCancel={onCancel}

        />

    );
}