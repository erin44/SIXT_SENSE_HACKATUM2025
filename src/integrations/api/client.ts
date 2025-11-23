const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

class APIClient {
    private baseURL: string;

    constructor(baseURL: string = API_BASE_URL) {
        this.baseURL = baseURL;
    }

    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const url = `${this.baseURL}${endpoint}`;
        const method = options.method || 'GET';

        const config: RequestInit = {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        };

        try {
            console.log(`[API] Requesting ${method} ${url}`);
            const response = await fetch(url, config);

            if (!response.ok) {
                const error = await response.json().catch(() => ({ error: response.statusText }));
                console.error('[API] Error:', error);
                throw new Error(error.error || `HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            console.log(`[API] Success ${method} ${url}`, data);
            return data;
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    }

    // Booking endpoints
    booking = {
        create: (data: any) =>
            this.request('/api/booking', {
                method: 'POST',
                body: JSON.stringify(data),
            }),

        fetch: (bookingId: string) =>
            this.request(`/api/booking/${bookingId}`),

        list: (limit: number = 20) =>
            this.request(`/api/bookings?limit=${limit}`),

        assign: (bookingId: string, type: 'vehicle' | 'protection' | 'addon', itemId: string, itemData?: any) =>
            this.request(`/api/booking/${bookingId}/assign/${type}?item_id=${itemId}`, {
                method: 'POST',
                body: JSON.stringify(itemData || {}),
            }),

        complete: (bookingId: string, data: any) =>
            this.request(`/api/booking/${bookingId}/complete`, {
                method: 'POST',
                body: JSON.stringify(data),
            }),
    };

    // Recommendations
    recommendations = (bookingId: string, bookingData: any) =>
        this.request('/api/recommendations', {
            method: 'POST',
            body: JSON.stringify({ bookingId, bookingData }),
        });

    // Voice chat
    voice = {
        chat: (messages: any[], extractContext: boolean = false, currentContext?: any) =>
            this.request('/api/voice/chat', {
                method: 'POST',
                body: JSON.stringify({ messages, extractContext, currentContext }),
            }),
    };

    // Car control
    car = {
        lock: (bookingId: string) =>
            this.request(`/api/car/${bookingId}/lock`, { method: 'POST' }),

        unlock: (bookingId: string) =>
            this.request(`/api/car/${bookingId}/unlock`, { method: 'POST' }),

        flashLights: (bookingId: string) =>
            this.request(`/api/car/${bookingId}/lights`, { method: 'POST' }),
    };

    // Mapbox
    mapbox = {
        getToken: () => this.request('/api/mapbox/token'),
    };

    // POIs
    pois = (location: string | { lat: number; lng: number }) =>
        this.request('/api/pois', {
            method: 'POST',
            body: JSON.stringify({ location }),
        });

    // Weather
    weather = (location: string, startDate?: string, endDate?: string) =>
        this.request('/api/weather', {
            method: 'POST',
            body: JSON.stringify({ location, startDate, endDate }),
        });

    // Admin
    admin = {
        cleanup: (daysOld: number = 30) =>
            this.request(`/api/admin/cleanup?days_old=${daysOld}`, { method: 'POST' }),
    };
}

// Export singleton instance
export const api = new APIClient();

// Also export backwards-compatible interface that mimics Supabase
export const supabaseMock = {
    functions: {
        invoke: async (functionName: string, options: { body?: any } = {}) => {
            const body = options.body || {};

            try {
                let result;

                switch (functionName) {
                    case 'sixt-booking':
                        if (body.action === 'create') {
                            const booking = await api.booking.create(body.bookingData);
                            result = { booking };
                        } else if (body.action === 'fetch') {
                            const booking = await api.booking.fetch(body.bookingId);
                            result = { booking };
                        }
                        break;

                    case 'sixt-assign':
                        result = await api.booking.assign(body.bookingId, body.type, body.itemId, body.itemData);
                        break;

                    case 'sixt-complete':
                        result = await api.booking.complete(body.bookingId, body);
                        break;

                    case 'booking-recommendations':
                        result = await api.recommendations(body.bookingId, body.bookingData);
                        break;

                    case 'voice-chat':
                        result = await api.voice.chat(body.messages, body.extractContext, body.currentContext);
                        break;

                    case 'sixt-car-control':
                        if (body.action === 'lock') result = await api.car.lock(body.bookingId);
                        else if (body.action === 'unlock') result = await api.car.unlock(body.bookingId);
                        else if (body.action === 'flash') result = await api.car.flashLights(body.bookingId);
                        break;

                    case 'get-mapbox-token':
                        result = await api.mapbox.getToken();
                        break;

                    case 'get-pois':
                        result = await api.pois(body.location);
                        break;

                    case 'get-weather':
                        result = await api.weather(body.location, body.startDate, body.endDate);
                        break;

                    default:
                        throw new Error(`Unknown function: ${functionName}`);
                }

                return { data: result, error: null };
            } catch (error: any) {
                return { data: null, error: { message: error.message } };
            }
        },
    },

    from: (table: string) => {
        const queryBuilder = {
            _limit: 20,
            _order: null as any,
            _eq: null as any,
            _single: false,
            _maybeSingle: false,

            select: (columns: string = '*') => queryBuilder,

            order: (column: string, options: any = {}) => {
                queryBuilder._order = { column, ...options };
                return queryBuilder;
            },

            limit: (limit: number) => {
                queryBuilder._limit = limit;
                return queryBuilder;
            },

            eq: (column: string, value: any) => {
                queryBuilder._eq = { column, value };
                return queryBuilder;
            },

            single: () => {
                queryBuilder._single = true;
                return queryBuilder;
            },

            maybeSingle: () => {
                queryBuilder._maybeSingle = true;
                return queryBuilder;
            },

            insert: (data: any) => {
                // Handle insert specifically
                return {
                    select: () => ({
                        single: () => ({
                            then: async (resolve: Function, reject: Function) => {
                                try {
                                    const booking = await api.booking.create(data);
                                    resolve({ data: booking, error: null });
                                } catch (e) {
                                    resolve({ data: null, error: e });
                                }
                            }
                        })
                    })
                };
            },

            update: (data: any) => {
                // Handle update specifically
                return {
                    eq: (column: string, value: any) => ({
                        select: () => ({
                            single: () => ({
                                then: async (resolve: Function, reject: Function) => {
                                    try {
                                        const booking = await api.booking.complete(value, data);
                                        resolve({ data: booking, error: null });
                                    } catch (e) {
                                        resolve({ data: null, error: e });
                                    }
                                }
                            })
                        })
                    })
                };
            },

            then: async (resolve: Function, reject: Function) => {
                try {
                    // Handle fetch by ID (eq)
                    if (queryBuilder._eq) {
                        const booking = await api.booking.fetch(queryBuilder._eq.value);
                        resolve({ data: booking, error: null });
                        return;
                    }

                    // Handle list
                    const bookings = await api.booking.list(queryBuilder._limit);
                    resolve({ data: bookings, error: null });
                } catch (error) {
                    // Handle maybeSingle (return null instead of error)
                    if (queryBuilder._maybeSingle) {
                        resolve({ data: null, error: null });
                        return;
                    }
                    console.error("Supabase mock error:", error);
                    resolve({ data: null, error });
                }
            }
        };
        return queryBuilder;
    },

    // Mock channel for realtime (will implement SSE later)
    channel: (name: string) => ({
        on: () => ({ subscribe: () => { } }),
        subscribe: () => { },
    }),

    removeChannel: () => { },
};
