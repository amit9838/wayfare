// Everything on screen that is not real yet lives here: the collections,
// environment names and cookie jar. Replace as each feature is built.
import {Method} from "./design-system/method";
import type {Row} from "./lib/rows";

export type SavedRequest = {
    name: string;
    method: Method;
    url: string;
    file: string;
    descriptions?: Record<string, string>;
    headers?: Row[];
};
export type Folder = { name: string; closed?: boolean; items: Array<Folder | SavedRequest> };

export const workspace = {name: 'payments-service', cookies: 'Cookie jar: 2 cookies'};

export const environments = ['local', 'staging', 'production'];
export const initialEnvironment = 'staging';

const listPayments: SavedRequest = {
    name: 'List payments',
    method: Method.Get,
    url: '{{baseUrl}}/v1/payments?status=succeeded&limit=50',
    file: 'collections/payments/list-payments.yaml',
    descriptions: {status: 'Filter by state', limit: 'Page size'},
    headers: [
        {on: true, key: 'Authorization', value: 'Bearer {{token}}'},
        {on: true, key: 'Accept', value: 'application/json'},
        {on: true, key: 'Content-Type', value: 'application/json'},
        {on: true, key: 'User-Agent', value: 'Wayfare'},
    ],
};

const createPayment: SavedRequest = {name: 'Create payment', method: Method.Post, url: '{{baseUrl}}/v1/payments', file: 'collections/payments/create-payment.yaml'};

export const initiallyOpen = [listPayments, createPayment];

export const collections: Folder[] = [
    {
        name: workspace.name,
        items: [
            {name: 'auth', items: [{name: 'Get token', method: Method.Post, url: '{{baseUrl}}/oauth/token', file: 'collections/auth/get-token.yaml'}]},
            {
                name: 'payments',
                items: [
                    listPayments,
                    createPayment,
                    {name: 'Refund payment', method: Method.Patch, url: '{{baseUrl}}/v1/payments/{{paymentId}}/refund', file: 'collections/payments/refund-payment.yaml'},
                ],
            },
            {name: 'webhooks', closed: true, items: [{name: 'Register webhook', method: Method.Post, url: '{{baseUrl}}/v1/webhooks', file: 'collections/webhooks/register-webhook.yaml'}]},
            {name: 'mcp-tools', closed: true, items: [{name: 'List tools', method: Method.Post, url: '{{baseUrl}}/mcp', file: 'collections/mcp-tools/list-tools.yaml'}]},
        ],
    },
];
