// Everything on screen that is not real yet lives here: the collections, cookie
// jar and one canned response. Replace as each feature is built.
import {Method} from "./design-system/method";
import type {Row} from "./lib/rows";

export enum Phase {
    Dns = 'DNS',
    Tcp = 'TCP',
    Tls = 'TLS',
    Waiting = 'Waiting',
    Download = 'Download',
}

export type SampleResponse = {
    status: string;
    time: string;
    size: string;
    tests: string;
    timing: Array<{phase: Phase; start: number; end: number}>; // percent of total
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
    response: {
        status: '200 OK',
        time: '142 ms',
        size: '18.4 KB',
        tests: '3/3',
        timing: [
            {phase: Phase.Dns, start: 0, end: 6},
            {phase: Phase.Tcp, start: 6, end: 16},
            {phase: Phase.Tls, start: 16, end: 34},
            {phase: Phase.Waiting, start: 34, end: 86},
            {phase: Phase.Download, start: 86, end: 100},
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
