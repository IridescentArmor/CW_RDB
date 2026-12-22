import { useEffect, useRef } from 'react';
import L from 'leaflet';

import 'leaflet/dist/leaflet.css';

const colors = {
    PLANNED: '#c18b26',
    LOADING: '#d97706',
    IN_FLIGHT: '#176f93',
    UNLOADING: '#8b5cf6',
    COMPLETED: '#299460',
    CANCELLED: '#b74747'
};

const statuses = {
    PLANNED: 'Заплановано',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано'
};

const aircraftStatuses = {
    FREE: 'Вільний',
    RESERVED: 'Зарезервований',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    MAINTENANCE: 'Обслуговування'
};


function hasCoordinates(airport) {

    return Boolean(
        airport &&
        airport.Latitude != null &&
        airport.Longitude != null &&
        Number.isFinite(Number(airport.Latitude)) &&
        Number.isFinite(Number(airport.Longitude))
    );
}


function getCoordinates(airport) {

    return [
        Number(airport.Latitude),
        Number(airport.Longitude)
    ];
}

function airportCode(airport) {

    return airport.IataCode || airport.IcaoCode;
}

function getTime(value) {

    if (!value) return NaN;

    return Date.parse(
        value.replace(' ', 'T') +
        (value.endsWith('Z') ? '' : 'Z')
    );
}


function getProgress(flight, now) {

    if (flight.Status === 'COMPLETED' ||
        flight.Status === 'UNLOADING') {
        return 1;
    }

    if (flight.Status !== 'IN_FLIGHT') {
        return 0;
    }

    const start = getTime(flight.ActualDeparture);
    const end = getTime(flight.ScheduledArrival);

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end <= start
    ) {
        return null;
    }

    const progress = (now - start) / (end - start);


    return Math.max(
        0,
        Math.min(0.98, progress)
    );
}


function getRoute(from, to) {

    const start = getCoordinates(from);
    const end = getCoordinates(to);


    let difference = end[1] - start[1];

    if (difference > 180) difference -= 360;
    if (difference < -180) difference += 360;

    return [
        start,
        [
            end[0],
            start[1] + difference
        ]
    ];
}


function getPosition(points, progress) {

    return [
        points[0][0] +
            (points[1][0] - points[0][0]) * progress,

        points[0][1] +
            (points[1][1] - points[0][1]) * progress
    ];
}


function popupContent(title, lines) {

    const container = document.createElement('div');

    container.className = 'air-map-popup';

    const heading = document.createElement('h3');
    heading.textContent = title;

    container.appendChild(heading);

    for (const line of lines) {

        const element = document.createElement('p');

        element.textContent = line;

        container.appendChild(element);
    }

    return container;
}


function planeIcon(points) {

    const latitude =
        points[1][0] - points[0][0];

    const longitude =
        points[1][1] - points[0][1];

    const averageLatitude =
        (points[0][0] + points[1][0]) / 2;

    const angle = Math.atan2(
        longitude *
            Math.cos(averageLatitude * Math.PI / 180),
        latitude
    ) * 180 / Math.PI;

    return L.divIcon({

        className: 'air-map-plane',

        html: `
            <svg viewBox="0 0 32 32"
                 style="transform: rotate(${angle}deg)">
                <path
                    d="M16 2 L19 5 L19 12
                       L30 19 L30 23 L19 18
                       L19 25 L23 28 L23 30
                       L16 28 L9 30 L9 28
                       L13 25 L13 18 L2 23
                       L2 19 L13 12 L13 5 Z"
                    fill="#176f93"
                    stroke="white"
                    stroke-width="1.5"
                />
            </svg>
        `,

        iconSize: [36, 36],
        iconAnchor: [18, 18]
    });
}

export default function AirMap({

    airports = [],
    flights = [],
    aircraft = [],
    allFlights = flights,
    serverTime,
    onSelectFlight

}) {

    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const layersRef = useRef(null);
    const fittedRef = useRef(false);


    useEffect(() => {

        const map = L.map(containerRef.current, {
            zoomControl: true,
            worldCopyJump: true,
            minZoom: 2
        }).setView([52, 18], 4);

        L.tileLayer(
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            {
                maxZoom: 19,

                attribution:
                    '&copy; <a href="https://www.openstreetmap.org/copyright">' +
                    'OpenStreetMap contributors</a>'
            }
        ).addTo(map);

        mapRef.current = map;

        layersRef.current = L.layerGroup()
            .addTo(map);

        const observer = new ResizeObserver(() => {
            map.invalidateSize();
        });

        observer.observe(containerRef.current);

        return () => {

            observer.disconnect();

            map.remove();

            mapRef.current = null;
            layersRef.current = null;
            fittedRef.current = false;
        };

    }, []);


    useEffect(() => {

        const map = mapRef.current;
        const layers = layersRef.current;

        if (!map || !layers) return;

        layers.clearLayers();

        const validAirports = airports.filter(
            hasCoordinates
        );

        const airportsById = new Map(
            validAirports.map(a => [
                Number(a.Id),
                a
            ])
        );

        const movingPlanes = [];

        const timeOffset = serverTime
            ? serverTime - Date.now()
            : 0;


        for (const airport of validAirports) {

            const coordinates = getCoordinates(airport);

            const groundedAircraft = aircraft.filter(a =>
                a.CurrentAirportId != null &&
                Number(a.CurrentAirportId) ===
                Number(airport.Id)
            );

            const departures = allFlights.filter(f =>
                Number(f.DepartureAirportId) ===
                Number(airport.Id) &&
                f.Status === 'PLANNED'
            );

            const arrivals = allFlights.filter(f =>
                Number(f.ArrivalAirportId) ===
                Number(airport.Id) &&
                ['PLANNED', 'LOADING', 'IN_FLIGHT']
                    .includes(f.Status)
            );


            L.circleMarker(coordinates, {

                radius: 15,
                color: '#176f93',
                weight: 1,
                fillColor: '#176f93',
                fillOpacity: 0.13,
                opacity: 0.35,
                interactive: false

            }).addTo(layers);


            const marker = L.circleMarker(coordinates, {

                radius: 7,
                color: '#ffffff',
                weight: 2,
                fillColor: '#176f93',
                fillOpacity: 1

            }).addTo(layers);

            const codeLabel = document.createElement('span');

            codeLabel.textContent = airportCode(airport);

            marker.bindTooltip(codeLabel, {

                permanent: true,
                direction: 'bottom',
                offset: [0, 7],
                className: 'air-map-airport-label'

            });

            const lines = [
                airport.Name,
                airport.City + ', ' + airport.Country,
                'ICAO: ' + airport.IcaoCode,
                'Літаків в аеропорту (оцінка): ' +
                    groundedAircraft.length,
                'Заплановані відправлення: ' +
                    departures.length,
                'Очікувані прибуття: ' +
                    arrivals.length
            ];

            for (const plane of groundedAircraft.slice(0, 8)) {

                lines.push(
                    plane.RegistrationNumber +
                    ' — ' +
                    plane.AircraftType +
                    ' — ' +
                    (aircraftStatuses[plane.Status] || plane.Status) +
                    (plane.LocationSource === 'BASE'
                        ? ' (за базою)'
                        : '')
                );
            }

            marker.bindPopup(
                popupContent(
                    airportCode(airport),
                    lines
                )
            );
        }


        for (const flight of flights) {

            const from = airportsById.get(
                Number(flight.DepartureAirportId)
            );

            const to = airportsById.get(
                Number(flight.ArrivalAirportId)
            );

            if (!from || !to) continue;

            const points = getRoute(from, to);

            const active = flight.Status === 'IN_FLIGHT';

            const line = L.polyline(points, {

                color: colors[flight.Status] || '#758596',

                weight: active ? 4 : 2.5,

                opacity: active ? 0.95 : 0.65,

                dashArray:
                    flight.Status === 'PLANNED' ||
                    flight.Status === 'CANCELLED'
                        ? '7 7'
                        : null

            }).addTo(layers);

            function makeFlightPopup() {

                return popupContent(
                    flight.FlightNumber,
                    [
                        airportCode(from) +
                            ' → ' + airportCode(to),

                        statuses[flight.Status] ||
                            flight.Status,

                        flight.AircraftType,
                        flight.RegistrationNumber,

                        'Відправлення: ' +
                            flight.ScheduledDeparture +
                            ' UTC',

                        'Прибуття: ' +
                            flight.ScheduledArrival +
                            ' UTC',

                        'Вантажів: ' + flight.CargoCount,

                        'Маса: ' +
                            flight.TotalWeightTonnes + ' т'
                    ]
                );
            }

            line.bindPopup(makeFlightPopup());

            line.on('click', () => {

                if (onSelectFlight) {
                    onSelectFlight(flight.Id);
                }
            });


            if (active) {

                const progress = getProgress(
                    flight,
                    Date.now() + timeOffset
                );

                if (progress === null) continue;

                const plane = L.marker(
                    getPosition(points, progress),
                    {
                        icon: planeIcon(points),
                        zIndexOffset: 1000
                    }
                ).addTo(layers);

                const planeLabel =
                    document.createElement('span');

                planeLabel.textContent =
                    flight.FlightNumber;

                plane.bindTooltip(planeLabel);

                plane.bindPopup(makeFlightPopup());

                plane.on('click', () => {

                    if (onSelectFlight) {
                        onSelectFlight(flight.Id);
                    }
                });

                movingPlanes.push({
                    marker: plane,
                    flight,
                    points
                });
            }
        }


        if (
            !fittedRef.current &&
            validAirports.length > 0
        ) {

            map.fitBounds(
                validAirports.map(getCoordinates),
                {
                    padding: [45, 45],
                    maxZoom: 7
                }
            );

            fittedRef.current = true;
        }


        const timer = setInterval(() => {

            const now = Date.now() + timeOffset;

            for (const plane of movingPlanes) {

                const progress = getProgress(
                    plane.flight,
                    now
                );

                if (progress !== null) {

                    plane.marker.setLatLng(
                        getPosition(
                            plane.points,
                            progress
                        )
                    );
                }
            }

        }, 1000);

        return () => {
            clearInterval(timer);
        };

    }, [
        airports,
        flights,
        aircraft,
        allFlights,
        serverTime,
        onSelectFlight
    ]);

    return (
        <div
            className="air-map-canvas"
            ref={containerRef}
        />
    );
}