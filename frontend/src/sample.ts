// Everything on screen that is not real yet lives here: the collections, git
// state, cookie jar and one canned response. Replace as each feature is built.
import type {Row} from "./keyvalue";

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type SampleResponse = {
    status: string;
    time: string;
    size: string;
    tests: string;
    timing: Array<{phase: string; start: number; end: number}>; // percent of total
    body: string;
};
export type SavedRequest = {
    name: string;
    method: Method;
    url: string;
    file: string;
    descriptions?: Record<string, string>;
    headers?: Row[];
    response?: SampleResponse;
};
export type Folder = { name: string; closed?: boolean; items: Array<Folder | SavedRequest> };

export const workspace = {name: 'payments-service', branch: 'main · clean', changes: '3 files changed since last commit', cookies: 'Cookie jar: 2 cookies'};

const listPayments: SavedRequest = {
    name: 'List payments',
    method: 'GET',
    url: '{{baseUrl}}/v1/payments?status=succeeded&limit=50',
    file: 'collections/payments/list-payments.yaml',
    descriptions: {status: 'Filter by state', limit: 'Page size'},
    headers: [
        {on: true, key: 'Authorization', value: 'Bearer {{token}}'},
        {on: true, key: 'Accept', value: 'application/json'},
        {on: true, key: 'Content-Type', value: 'application/json'},
        {on: true, key: 'User-Agent', value: 'Wayfare'},
    ],
    response: {
        status: '200 OK',
        time: '142 ms',
        size: '18.4 KB',
        tests: '3/3',
        timing: [
            {phase: 'DNS', start: 0, end: 6},
            {phase: 'TCP', start: 6, end: 16},
            {phase: 'TLS', start: 16, end: 34},
            {phase: 'Waiting', start: 34, end: 86},
            {phase: 'Download', start: 86, end: 100},
        ],
        body: `{
  "data": [
    {
      "id": "pay_3Nf8Kq",
      "amount": 4999,
      "currency": "inr",
      "status": "succeeded"
    },
    …
  ],
  "has_more": true
}`,
    },
};

const createPayment: SavedRequest = {name: 'Create payment', method: 'POST', url: '{{baseUrl}}/v1/payments', file: 'collections/payments/create-payment.yaml'};

export const initiallyOpen = [listPayments, createPayment];

export const collections: Folder[] = [
    {
        name: workspace.name,
        items: [
            {name: 'auth', items: [{name: 'Get token', method: 'POST', url: '{{baseUrl}}/oauth/token', file: 'collections/auth/get-token.yaml'}]},
            {
                name: 'payments',
                items: [
                    listPayments,
                    createPayment,
                    {name: 'Refund payment', method: 'PATCH', url: '{{baseUrl}}/v1/payments/{{paymentId}}/refund', file: 'collections/payments/refund-payment.yaml'},
                ],
            },
            {name: 'webhooks', closed: true, items: [{name: 'Register webhook', method: 'POST', url: '{{baseUrl}}/v1/webhooks', file: 'collections/webhooks/register-webhook.yaml'}]},
            {name: 'mcp-tools', closed: true, items: [{name: 'List tools', method: 'POST', url: '{{baseUrl}}/mcp', file: 'collections/mcp-tools/list-tools.yaml'}]},
        ],
    },
];
